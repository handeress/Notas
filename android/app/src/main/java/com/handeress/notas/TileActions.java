package com.handeress.notas;

import android.app.PendingIntent;
import android.content.Intent;
import android.os.Build;
import android.service.quicksettings.TileService;

public abstract class TileActions extends TileService {
    protected abstract String mode();
    @Override public void onClick() {
        super.onClick();
        if (isLocked()) { unlockAndRun(this::launch); } else launch();
    }
    private void launch() {
        Intent i = MainActivity.intentFor(this,mode(),null);
        if (Build.VERSION.SDK_INT >= 34) {
            PendingIntent p=PendingIntent.getActivity(this,mode()==null?1:mode().hashCode(),i,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
            startActivityAndCollapse(p);
        } else {
            startActivityAndCollapse(i);
        }
    }
    public static final class TileNew extends TileActions { @Override protected String mode(){return "new";} }
    public static final class TileHome extends TileActions { @Override protected String mode(){return null;} }
    public static final class TileSearch extends TileActions { @Override protected String mode(){return "search";} }
}
