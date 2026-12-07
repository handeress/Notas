package com.handeress.notas;
import android.content.Context;
import android.content.Intent;
import android.view.View;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;
import org.json.JSONArray;
import org.json.JSONObject;
public class NotesWidgetService extends RemoteViewsService {
    @Override public RemoteViewsFactory onGetViewFactory(Intent intent){return new NotesFactory(getApplicationContext());}
    private static final class NotesFactory implements RemoteViewsFactory {
        private final Context context;
        private JSONArray notes=new JSONArray();
        NotesFactory(Context context){this.context=context;}
        @Override public void onCreate(){onDataSetChanged();}
        @Override public void onDestroy(){notes=new JSONArray();}
        @Override public void onDataSetChanged(){
            try{notes=new JSONArray(context.getSharedPreferences("notes_widget",Context.MODE_PRIVATE).getString("recent","[]"));}
            catch(Exception ignored){notes=new JSONArray();}
        }
        @Override public int getCount(){return notes.length();}
        @Override public RemoteViews getViewAt(int position){
            if(position<0||position>=notes.length())return null;
            RemoteViews row=new RemoteViews(context.getPackageName(),R.layout.widget_note_item);
            try{
                JSONObject note=notes.getJSONObject(position);
                String title=note.optString("title","").trim();
                String body=note.optString("body","").trim();
                boolean hasTitle=!title.isEmpty()&&!"Sin título".equalsIgnoreCase(title);
                if(hasTitle){
                    row.setTextViewText(R.id.widget_item_title,title);
                    row.setViewVisibility(R.id.widget_item_title,View.VISIBLE);
                    row.setTextViewText(R.id.widget_item_body,body);
                    row.setInt(R.id.widget_item_body,"setMaxLines",1);
                    row.setViewVisibility(R.id.widget_item_body,body.isEmpty()?View.GONE:View.VISIBLE);
                }else{
                    row.setViewVisibility(R.id.widget_item_title,View.GONE);
                    row.setTextViewText(R.id.widget_item_body,body.isEmpty()?"Sin título":body);
                    row.setInt(R.id.widget_item_body,"setMaxLines",2);
                    row.setViewVisibility(R.id.widget_item_body,View.VISIBLE);
                }
                Intent fill=new Intent();
                fill.putExtra("id",note.optString("id",""));
                row.setOnClickFillInIntent(R.id.widget_item_root,fill);
            }catch(Exception ignored){}
            return row;
        }
        @Override public RemoteViews getLoadingView(){return null;}
        @Override public int getViewTypeCount(){return 1;}
        @Override public long getItemId(int position){JSONObject item=notes.optJSONObject(position);return item==null?position:item.optString("id","").hashCode();}
        @Override public boolean hasStableIds(){return true;}
    }
}