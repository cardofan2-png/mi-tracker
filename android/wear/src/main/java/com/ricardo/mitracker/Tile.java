package com.ricardo.mitracker;

import static androidx.wear.protolayout.ColorBuilders.argb;
import static androidx.wear.protolayout.DimensionBuilders.dp;
import static androidx.wear.protolayout.DimensionBuilders.sp;

import android.content.res.Configuration;
import android.graphics.BitmapFactory;

import androidx.concurrent.futures.CallbackToFutureAdapter;
import androidx.wear.protolayout.ActionBuilders;
import androidx.wear.protolayout.LayoutElementBuilders;
import androidx.wear.protolayout.ModifiersBuilders;
import androidx.wear.protolayout.ResourceBuilders;
import androidx.wear.protolayout.TimelineBuilders;
import androidx.wear.tiles.RequestBuilders;
import androidx.wear.tiles.TileBuilders;
import androidx.wear.tiles.TileService;

import com.google.common.util.concurrent.ListenableFuture;

import org.json.JSONObject;

import java.util.Arrays;

/** Pantalla rápida del reloj (se desliza desde la esfera): Moki, calorías que quedan, agua y botón +agua. */
public class Tile extends TileService {
    static final int MORADO = 0xFF5B3DF5, LILA = 0xFFCFC6FF, BLANCO = 0xFFFFFFFF, NARANJA = 0xFFFF8A3D;

    static <T> ListenableFuture<T> listo(T v) { return CallbackToFutureAdapter.getFuture(c -> c.set(v)); }

    /** La imagen de Moki cambia con el avance: su versión hace que el reloj la vuelva a pedir. */
    String version() {
        byte[] b = Estado.mokiBytes(this);
        return b == null ? "base" : "m" + Arrays.hashCode(b);
    }

    @Override protected ListenableFuture<TileBuilders.Tile> onTileRequest(RequestBuilders.TileRequest req) {
        if ("agua".equals(req.getCurrentState().getLastClickableId())) Estado.sumarAgua(this, true);
        Pasos.reintentar(this);
        JSONObject d = Estado.data(this);
        String pasos = Pasos.linea(this, d);
        if (getString(R.string.pasos_mal).equals(pasos)) pasos = null; // aviso largo: aquí no hay scroll y se saldría; se lee en la app
        Configuration cf = getResources().getConfiguration();
        float lado = pasos != null && Estado.listo(d) ? 32 : 48; // con la línea de pasos, Moki más pequeño: cabe en esferas de 192 dp
        if (Estado.listo(d) && cf.fontScale > 1.1f && cf.screenWidthDp < 213) lado -= 12; // letra grande en reloj pequeño: el botón no se corta abajo
        float margen = !Estado.listo(d) && cf.isScreenRound() ? cf.screenWidthDp * 0.08f : 0; // «Abre MokiFit…» no llega al borde redondo
        ModifiersBuilders.Clickable abrir = new ModifiersBuilders.Clickable.Builder().setId("abrir")
                .setOnClick(new ActionBuilders.LaunchAction.Builder().setAndroidActivity(new ActionBuilders.AndroidActivity.Builder()
                        .setPackageName(getPackageName()).setClassName(Reloj.class.getName()).build()).build()).build();
        LayoutElementBuilders.Column.Builder col = new LayoutElementBuilders.Column.Builder()
                .setHorizontalAlignment(LayoutElementBuilders.HORIZONTAL_ALIGN_CENTER)
                .setModifiers(new ModifiersBuilders.Modifiers.Builder().setClickable(abrir)
                        .setPadding(new ModifiersBuilders.Padding.Builder().setStart(dp(margen)).setEnd(dp(margen)).build()).build())
                .addContent(new LayoutElementBuilders.Image.Builder().setResourceId("moki").setWidth(dp(lado)).setHeight(dp(lado)).build());
        if (!Estado.listo(d)) {
            col.addContent(texto("MokiFit", 20, NARANJA, true)).addContent(texto(getString(R.string.abrir), 12, LILA, false));
            if (pasos != null) col.addContent(texto(pasos, 13, BLANCO, true));
        } else {
            int ml = Estado.agua(this, d);
            ModifiersBuilders.Clickable sumar = new ModifiersBuilders.Clickable.Builder().setId("agua")
                    .setOnClick(new ActionBuilders.LoadAction.Builder().build()).build();
            col.addContent(texto(Estado.num(Math.abs(Estado.quedan(d)), d), 30, BLANCO, true))
               .addContent(texto(Estado.etiquetaKcal(this, d), 12, LILA, false))
               .addContent(new LayoutElementBuilders.Spacer.Builder().setHeight(dp(4)).build())
               .addContent(texto(Estado.t(this, d, "agua", R.string.agua) + "  " + Estado.litros(ml, d) + " / " + Estado.litros(Estado.metaAgua(d), d) + " L", 13, BLANCO, true));
            if (pasos != null) col.addContent(texto(pasos, 13, BLANCO, true));
            col.addContent(new LayoutElementBuilders.Spacer.Builder().setHeight(dp(6)).build())
               .addContent(new LayoutElementBuilders.Box.Builder().setWidth(dp(110)).setHeight(dp(36))
                       .setModifiers(new ModifiersBuilders.Modifiers.Builder().setClickable(sumar)
                               .setBackground(new ModifiersBuilders.Background.Builder().setColor(argb(MORADO))
                                       .setCorner(new ModifiersBuilders.Corner.Builder().setRadius(dp(18)).build()).build()).build())
                       .addContent(texto("+" + Estado.vaso(d) + " ml", 14, BLANCO, true)).build());
        }
        return listo(new TileBuilders.Tile.Builder()
                .setResourcesVersion(version())
                .setFreshnessIntervalMillis(30 * 60 * 1000) // a medianoche el día arranca en cero
                .setTileTimeline(TimelineBuilders.Timeline.fromLayoutElement(col.build()))
                .build());
    }

    @Override protected ListenableFuture<ResourceBuilders.Resources> onTileResourcesRequest(RequestBuilders.ResourcesRequest req) {
        byte[] b = Estado.mokiBytes(this);
        ResourceBuilders.ImageResource img;
        if (b != null) {
            BitmapFactory.Options o = new BitmapFactory.Options();
            o.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(b, 0, b.length, o);
            img = new ResourceBuilders.ImageResource.Builder().setInlineResource(new ResourceBuilders.InlineImageResource.Builder()
                    .setData(b).setWidthPx(o.outWidth).setHeightPx(o.outHeight).setFormat(ResourceBuilders.IMAGE_FORMAT_UNDEFINED).build()).build();
        } else {
            img = new ResourceBuilders.ImageResource.Builder().setAndroidResourceByResId(
                    new ResourceBuilders.AndroidImageResourceByResId.Builder().setResourceId(R.drawable.moki).build()).build();
        }
        return listo(new ResourceBuilders.Resources.Builder().setVersion(version()).addIdToImageMapping("moki", img).build());
    }

    static LayoutElementBuilders.Text texto(String s, float tam, int color, boolean negrita) {
        return new LayoutElementBuilders.Text.Builder().setText(s).setMaxLines(2)
                .setFontStyle(new LayoutElementBuilders.FontStyle.Builder().setSize(sp(tam)).setColor(argb(color))
                        .setWeight(negrita ? LayoutElementBuilders.FONT_WEIGHT_BOLD : LayoutElementBuilders.FONT_WEIGHT_NORMAL).build())
                .build();
    }
}
