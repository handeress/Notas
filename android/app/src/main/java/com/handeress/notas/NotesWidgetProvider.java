package com.handeress.notas;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.view.View;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;

public class NotesWidgetProvider extends AppWidgetProvider {
    private static final int[] ROWS = {R.id.row1,R.id.row2,R.id.row3};
    private static final int[] TITLES = {R.id.note1,R.id.note2,R.id.note3};
    public static void updateAll(Context ctx){
        AppWidgetManager mgr=AppWidgetManager.getInstance(ctx);
        ComponentName cn=new ComponentName(ctx,NotesWidgetProvider.class);
        for(int id:mgr.getAppWidgetIds(cn))updateOne(ctx,mgr,id);
    }
    private static PendingIntent pending(Context ctx, String mode,String id,int request) {
        Intent i=MainActivity.intentFor(ctx,mode,id);
        return PendingIntent.getActivity(ctx,request,i,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
    }
    private static void updateOne(Context ctx,AppWidgetManager mgr,int widgetId){
        RemoteViews views=new RemoteViews(ctx.getPackageName(),R.layout.widget_notes);
        views.setOnClickPendingIntent(R.id.widget_new,pending(ctx,"new",null,widgetId*100+1));
        views.setOnClickPendingIntent(R.id.widget_open,pending(ctx,null,null,widgetId*100+2));
        String data=ctx.getSharedPreferences("notes_widget",Context.MODE_PRIVATE).getString("recent","[]");
        try {
            JSONArray arr=new JSONArray(data);
            for(int i=0;i<3;i++){
                if(i<arr.length()){
                    JSONObject obj=arr.getJSONObject(i);
                    views.setViewVisibility(ROWS[i],View.VISIBLE);
                    views.setTextViewText(TITLES[i],obj.optString("title","Sin título"));
                    views.setOnClickPendingIntent(ROWS[i],pending(ctx,null,obj.optString("id",""),widgetId*100+10+i));
                } else views.setViewVisibility(ROWS[i],View.GONE);
            }
        } catch(Exception ignored){}
        mgr.updateAppWidget(widgetId,views);
    }
    @Override public void onUpdate(Context ctx,AppWidgetManager mgr,int[] ids){
        for(int id:ids)updateOne(ctx,mgr,id);
    }
}
