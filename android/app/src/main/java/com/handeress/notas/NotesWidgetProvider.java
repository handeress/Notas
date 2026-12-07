package com.handeress.notas;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.widget.RemoteViews;
public class NotesWidgetProvider extends AppWidgetProvider {
    private static PendingIntent open(Context context,String mode,int request) {
        return PendingIntent.getActivity(context,request,MainActivity.intentFor(context,mode,null),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
    }
    private static void updateOne(Context context,AppWidgetManager manager,int widgetId){
        RemoteViews views=new RemoteViews(context.getPackageName(),R.layout.widget_notes);
        views.setOnClickPendingIntent(R.id.widget_open,open(context,null,widgetId*100+1));
        views.setOnClickPendingIntent(R.id.widget_new,open(context,"new",widgetId*100+2));
        Intent serviceIntent=new Intent(context,NotesWidgetService.class);
        serviceIntent.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,widgetId);
        serviceIntent.setData(Uri.parse("notas://widget/recent/"+widgetId));
        views.setRemoteAdapter(R.id.widget_list,serviceIntent);
        views.setEmptyView(R.id.widget_list,R.id.widget_empty);
        int flags=PendingIntent.FLAG_UPDATE_CURRENT;
        if(Build.VERSION.SDK_INT>=31)flags|=PendingIntent.FLAG_MUTABLE;
        PendingIntent template=PendingIntent.getActivity(context,widgetId*100+3,MainActivity.intentFor(context,null,null),flags);
        views.setPendingIntentTemplate(R.id.widget_list,template);
        manager.updateAppWidget(widgetId,views);
        manager.notifyAppWidgetViewDataChanged(widgetId,R.id.widget_list);
    }
    public static void updateAll(Context ctx){
        AppWidgetManager mgr=AppWidgetManager.getInstance(ctx);
        for(int id:mgr.getAppWidgetIds(new ComponentName(ctx,NotesWidgetProvider.class)))updateOne(ctx,mgr,id);
    }
    @Override public void onUpdate(Context c,AppWidgetManager m,int[] ids){for(int id:ids)updateOne(c,m,id);}
    @Override public void onAppWidgetOptionsChanged(Context c,AppWidgetManager m,int id,android.os.Bundle opts){super.onAppWidgetOptionsChanged(c,m,id,opts);updateOne(c,m,id);}
}