package com.aljin.whatsapp.data.db;

import android.database.Cursor;
import androidx.annotation.NonNull;
import androidx.room.CoroutinesRoom;
import androidx.room.EntityInsertionAdapter;
import androidx.room.RoomDatabase;
import androidx.room.RoomSQLiteQuery;
import androidx.room.SharedSQLiteStatement;
import androidx.room.util.CursorUtil;
import androidx.room.util.DBUtil;
import androidx.sqlite.db.SupportSQLiteStatement;
import java.lang.Class;
import java.lang.Exception;
import java.lang.Object;
import java.lang.Override;
import java.lang.String;
import java.lang.SuppressWarnings;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.Callable;
import javax.annotation.processing.Generated;
import kotlin.Unit;
import kotlin.coroutines.Continuation;
import kotlinx.coroutines.flow.Flow;

@Generated("androidx.room.RoomProcessor")
@SuppressWarnings({"unchecked", "deprecation"})
public final class StatusDao_Impl implements StatusDao {
  private final RoomDatabase __db;

  private final EntityInsertionAdapter<StatusEntity> __insertionAdapterOfStatusEntity;

  private final SharedSQLiteStatement __preparedStmtOfUpdateMediaPath;

  public StatusDao_Impl(@NonNull final RoomDatabase __db) {
    this.__db = __db;
    this.__insertionAdapterOfStatusEntity = new EntityInsertionAdapter<StatusEntity>(__db) {
      @Override
      @NonNull
      protected String createQuery() {
        return "INSERT OR REPLACE INTO `statuses` (`id`,`senderJid`,`senderName`,`timestamp`,`mediaType`,`caption`,`localMediaPath`,`rawMediaJson`) VALUES (?,?,?,?,?,?,?,?)";
      }

      @Override
      protected void bind(@NonNull final SupportSQLiteStatement statement,
          @NonNull final StatusEntity entity) {
        statement.bindString(1, entity.getId());
        statement.bindString(2, entity.getSenderJid());
        statement.bindString(3, entity.getSenderName());
        statement.bindLong(4, entity.getTimestamp());
        if (entity.getMediaType() == null) {
          statement.bindNull(5);
        } else {
          statement.bindString(5, entity.getMediaType());
        }
        statement.bindString(6, entity.getCaption());
        if (entity.getLocalMediaPath() == null) {
          statement.bindNull(7);
        } else {
          statement.bindString(7, entity.getLocalMediaPath());
        }
        if (entity.getRawMediaJson() == null) {
          statement.bindNull(8);
        } else {
          statement.bindString(8, entity.getRawMediaJson());
        }
      }
    };
    this.__preparedStmtOfUpdateMediaPath = new SharedSQLiteStatement(__db) {
      @Override
      @NonNull
      public String createQuery() {
        final String _query = "UPDATE statuses SET localMediaPath = ? WHERE id = ?";
        return _query;
      }
    };
  }

  @Override
  public Object upsert(final StatusEntity status, final Continuation<? super Unit> $completion) {
    return CoroutinesRoom.execute(__db, true, new Callable<Unit>() {
      @Override
      @NonNull
      public Unit call() throws Exception {
        __db.beginTransaction();
        try {
          __insertionAdapterOfStatusEntity.insert(status);
          __db.setTransactionSuccessful();
          return Unit.INSTANCE;
        } finally {
          __db.endTransaction();
        }
      }
    }, $completion);
  }

  @Override
  public Object updateMediaPath(final String id, final String path,
      final Continuation<? super Unit> $completion) {
    return CoroutinesRoom.execute(__db, true, new Callable<Unit>() {
      @Override
      @NonNull
      public Unit call() throws Exception {
        final SupportSQLiteStatement _stmt = __preparedStmtOfUpdateMediaPath.acquire();
        int _argIndex = 1;
        _stmt.bindString(_argIndex, path);
        _argIndex = 2;
        _stmt.bindString(_argIndex, id);
        try {
          __db.beginTransaction();
          try {
            _stmt.executeUpdateDelete();
            __db.setTransactionSuccessful();
            return Unit.INSTANCE;
          } finally {
            __db.endTransaction();
          }
        } finally {
          __preparedStmtOfUpdateMediaPath.release(_stmt);
        }
      }
    }, $completion);
  }

  @Override
  public Flow<List<StatusEntity>> observeStatuses() {
    final String _sql = "SELECT * FROM statuses ORDER BY timestamp DESC";
    final RoomSQLiteQuery _statement = RoomSQLiteQuery.acquire(_sql, 0);
    return CoroutinesRoom.createFlow(__db, false, new String[] {"statuses"}, new Callable<List<StatusEntity>>() {
      @Override
      @NonNull
      public List<StatusEntity> call() throws Exception {
        final Cursor _cursor = DBUtil.query(__db, _statement, false, null);
        try {
          final int _cursorIndexOfId = CursorUtil.getColumnIndexOrThrow(_cursor, "id");
          final int _cursorIndexOfSenderJid = CursorUtil.getColumnIndexOrThrow(_cursor, "senderJid");
          final int _cursorIndexOfSenderName = CursorUtil.getColumnIndexOrThrow(_cursor, "senderName");
          final int _cursorIndexOfTimestamp = CursorUtil.getColumnIndexOrThrow(_cursor, "timestamp");
          final int _cursorIndexOfMediaType = CursorUtil.getColumnIndexOrThrow(_cursor, "mediaType");
          final int _cursorIndexOfCaption = CursorUtil.getColumnIndexOrThrow(_cursor, "caption");
          final int _cursorIndexOfLocalMediaPath = CursorUtil.getColumnIndexOrThrow(_cursor, "localMediaPath");
          final int _cursorIndexOfRawMediaJson = CursorUtil.getColumnIndexOrThrow(_cursor, "rawMediaJson");
          final List<StatusEntity> _result = new ArrayList<StatusEntity>(_cursor.getCount());
          while (_cursor.moveToNext()) {
            final StatusEntity _item;
            final String _tmpId;
            _tmpId = _cursor.getString(_cursorIndexOfId);
            final String _tmpSenderJid;
            _tmpSenderJid = _cursor.getString(_cursorIndexOfSenderJid);
            final String _tmpSenderName;
            _tmpSenderName = _cursor.getString(_cursorIndexOfSenderName);
            final long _tmpTimestamp;
            _tmpTimestamp = _cursor.getLong(_cursorIndexOfTimestamp);
            final String _tmpMediaType;
            if (_cursor.isNull(_cursorIndexOfMediaType)) {
              _tmpMediaType = null;
            } else {
              _tmpMediaType = _cursor.getString(_cursorIndexOfMediaType);
            }
            final String _tmpCaption;
            _tmpCaption = _cursor.getString(_cursorIndexOfCaption);
            final String _tmpLocalMediaPath;
            if (_cursor.isNull(_cursorIndexOfLocalMediaPath)) {
              _tmpLocalMediaPath = null;
            } else {
              _tmpLocalMediaPath = _cursor.getString(_cursorIndexOfLocalMediaPath);
            }
            final String _tmpRawMediaJson;
            if (_cursor.isNull(_cursorIndexOfRawMediaJson)) {
              _tmpRawMediaJson = null;
            } else {
              _tmpRawMediaJson = _cursor.getString(_cursorIndexOfRawMediaJson);
            }
            _item = new StatusEntity(_tmpId,_tmpSenderJid,_tmpSenderName,_tmpTimestamp,_tmpMediaType,_tmpCaption,_tmpLocalMediaPath,_tmpRawMediaJson);
            _result.add(_item);
          }
          return _result;
        } finally {
          _cursor.close();
        }
      }

      @Override
      protected void finalize() {
        _statement.release();
      }
    });
  }

  @NonNull
  public static List<Class<?>> getRequiredConverters() {
    return Collections.emptyList();
  }
}
