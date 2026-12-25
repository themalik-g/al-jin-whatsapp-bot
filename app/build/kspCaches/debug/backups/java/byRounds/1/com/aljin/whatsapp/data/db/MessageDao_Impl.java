package com.aljin.whatsapp.data.db;

import android.database.Cursor;
import android.os.CancellationSignal;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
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
public final class MessageDao_Impl implements MessageDao {
  private final RoomDatabase __db;

  private final EntityInsertionAdapter<MessageEntity> __insertionAdapterOfMessageEntity;

  private final SharedSQLiteStatement __preparedStmtOfUpdateStatus;

  private final SharedSQLiteStatement __preparedStmtOfUpdateText;

  private final SharedSQLiteStatement __preparedStmtOfMarkDeleted;

  private final SharedSQLiteStatement __preparedStmtOfUpdateMediaPath;

  public MessageDao_Impl(@NonNull final RoomDatabase __db) {
    this.__db = __db;
    this.__insertionAdapterOfMessageEntity = new EntityInsertionAdapter<MessageEntity>(__db) {
      @Override
      @NonNull
      protected String createQuery() {
        return "INSERT OR REPLACE INTO `messages` (`id`,`chatJid`,`senderJid`,`senderName`,`fromMe`,`timestamp`,`text`,`mediaType`,`mimetype`,`fileName`,`localMediaPath`,`rawMediaJson`,`quotedId`,`quotedText`,`status`,`isDeleted`,`isRecoveredByGhost`,`isViewOnce`,`isViewOnceRevealed`) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)";
      }

      @Override
      protected void bind(@NonNull final SupportSQLiteStatement statement,
          @NonNull final MessageEntity entity) {
        statement.bindString(1, entity.getId());
        statement.bindString(2, entity.getChatJid());
        statement.bindString(3, entity.getSenderJid());
        statement.bindString(4, entity.getSenderName());
        final int _tmp = entity.getFromMe() ? 1 : 0;
        statement.bindLong(5, _tmp);
        statement.bindLong(6, entity.getTimestamp());
        statement.bindString(7, entity.getText());
        if (entity.getMediaType() == null) {
          statement.bindNull(8);
        } else {
          statement.bindString(8, entity.getMediaType());
        }
        if (entity.getMimetype() == null) {
          statement.bindNull(9);
        } else {
          statement.bindString(9, entity.getMimetype());
        }
        if (entity.getFileName() == null) {
          statement.bindNull(10);
        } else {
          statement.bindString(10, entity.getFileName());
        }
        if (entity.getLocalMediaPath() == null) {
          statement.bindNull(11);
        } else {
          statement.bindString(11, entity.getLocalMediaPath());
        }
        if (entity.getRawMediaJson() == null) {
          statement.bindNull(12);
        } else {
          statement.bindString(12, entity.getRawMediaJson());
        }
        if (entity.getQuotedId() == null) {
          statement.bindNull(13);
        } else {
          statement.bindString(13, entity.getQuotedId());
        }
        if (entity.getQuotedText() == null) {
          statement.bindNull(14);
        } else {
          statement.bindString(14, entity.getQuotedText());
        }
        statement.bindLong(15, entity.getStatus());
        final int _tmp_1 = entity.isDeleted() ? 1 : 0;
        statement.bindLong(16, _tmp_1);
        final int _tmp_2 = entity.isRecoveredByGhost() ? 1 : 0;
        statement.bindLong(17, _tmp_2);
        final int _tmp_3 = entity.isViewOnce() ? 1 : 0;
        statement.bindLong(18, _tmp_3);
        final int _tmp_4 = entity.isViewOnceRevealed() ? 1 : 0;
        statement.bindLong(19, _tmp_4);
      }
    };
    this.__preparedStmtOfUpdateStatus = new SharedSQLiteStatement(__db) {
      @Override
      @NonNull
      public String createQuery() {
        final String _query = "UPDATE messages SET status = ? WHERE id = ?";
        return _query;
      }
    };
    this.__preparedStmtOfUpdateText = new SharedSQLiteStatement(__db) {
      @Override
      @NonNull
      public String createQuery() {
        final String _query = "UPDATE messages SET text = ? WHERE id = ?";
        return _query;
      }
    };
    this.__preparedStmtOfMarkDeleted = new SharedSQLiteStatement(__db) {
      @Override
      @NonNull
      public String createQuery() {
        final String _query = "UPDATE messages SET isDeleted = 1, isRecoveredByGhost = ?, text = CASE WHEN ? IS NOT NULL AND ? != '' THEN ? ELSE text END WHERE id = ?";
        return _query;
      }
    };
    this.__preparedStmtOfUpdateMediaPath = new SharedSQLiteStatement(__db) {
      @Override
      @NonNull
      public String createQuery() {
        final String _query = "UPDATE messages SET localMediaPath = ?, isViewOnceRevealed = ? WHERE id = ?";
        return _query;
      }
    };
  }

  @Override
  public Object upsertAll(final List<MessageEntity> messages,
      final Continuation<? super Unit> $completion) {
    return CoroutinesRoom.execute(__db, true, new Callable<Unit>() {
      @Override
      @NonNull
      public Unit call() throws Exception {
        __db.beginTransaction();
        try {
          __insertionAdapterOfMessageEntity.insert(messages);
          __db.setTransactionSuccessful();
          return Unit.INSTANCE;
        } finally {
          __db.endTransaction();
        }
      }
    }, $completion);
  }

  @Override
  public Object updateStatus(final String id, final int status,
      final Continuation<? super Unit> $completion) {
    return CoroutinesRoom.execute(__db, true, new Callable<Unit>() {
      @Override
      @NonNull
      public Unit call() throws Exception {
        final SupportSQLiteStatement _stmt = __preparedStmtOfUpdateStatus.acquire();
        int _argIndex = 1;
        _stmt.bindLong(_argIndex, status);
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
          __preparedStmtOfUpdateStatus.release(_stmt);
        }
      }
    }, $completion);
  }

  @Override
  public Object updateText(final String id, final String newText,
      final Continuation<? super Unit> $completion) {
    return CoroutinesRoom.execute(__db, true, new Callable<Unit>() {
      @Override
      @NonNull
      public Unit call() throws Exception {
        final SupportSQLiteStatement _stmt = __preparedStmtOfUpdateText.acquire();
        int _argIndex = 1;
        _stmt.bindString(_argIndex, newText);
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
          __preparedStmtOfUpdateText.release(_stmt);
        }
      }
    }, $completion);
  }

  @Override
  public Object markDeleted(final String id, final boolean recovered, final String recoveredText,
      final Continuation<? super Unit> $completion) {
    return CoroutinesRoom.execute(__db, true, new Callable<Unit>() {
      @Override
      @NonNull
      public Unit call() throws Exception {
        final SupportSQLiteStatement _stmt = __preparedStmtOfMarkDeleted.acquire();
        int _argIndex = 1;
        final int _tmp = recovered ? 1 : 0;
        _stmt.bindLong(_argIndex, _tmp);
        _argIndex = 2;
        if (recoveredText == null) {
          _stmt.bindNull(_argIndex);
        } else {
          _stmt.bindString(_argIndex, recoveredText);
        }
        _argIndex = 3;
        if (recoveredText == null) {
          _stmt.bindNull(_argIndex);
        } else {
          _stmt.bindString(_argIndex, recoveredText);
        }
        _argIndex = 4;
        if (recoveredText == null) {
          _stmt.bindNull(_argIndex);
        } else {
          _stmt.bindString(_argIndex, recoveredText);
        }
        _argIndex = 5;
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
          __preparedStmtOfMarkDeleted.release(_stmt);
        }
      }
    }, $completion);
  }

  @Override
  public Object updateMediaPath(final String id, final String path, final boolean revealed,
      final Continuation<? super Unit> $completion) {
    return CoroutinesRoom.execute(__db, true, new Callable<Unit>() {
      @Override
      @NonNull
      public Unit call() throws Exception {
        final SupportSQLiteStatement _stmt = __preparedStmtOfUpdateMediaPath.acquire();
        int _argIndex = 1;
        _stmt.bindString(_argIndex, path);
        _argIndex = 2;
        final int _tmp = revealed ? 1 : 0;
        _stmt.bindLong(_argIndex, _tmp);
        _argIndex = 3;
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
  public Flow<List<MessageEntity>> observeMessages(final String chatJid) {
    final String _sql = "SELECT * FROM messages WHERE chatJid = ? ORDER BY timestamp ASC";
    final RoomSQLiteQuery _statement = RoomSQLiteQuery.acquire(_sql, 1);
    int _argIndex = 1;
    _statement.bindString(_argIndex, chatJid);
    return CoroutinesRoom.createFlow(__db, false, new String[] {"messages"}, new Callable<List<MessageEntity>>() {
      @Override
      @NonNull
      public List<MessageEntity> call() throws Exception {
        final Cursor _cursor = DBUtil.query(__db, _statement, false, null);
        try {
          final int _cursorIndexOfId = CursorUtil.getColumnIndexOrThrow(_cursor, "id");
          final int _cursorIndexOfChatJid = CursorUtil.getColumnIndexOrThrow(_cursor, "chatJid");
          final int _cursorIndexOfSenderJid = CursorUtil.getColumnIndexOrThrow(_cursor, "senderJid");
          final int _cursorIndexOfSenderName = CursorUtil.getColumnIndexOrThrow(_cursor, "senderName");
          final int _cursorIndexOfFromMe = CursorUtil.getColumnIndexOrThrow(_cursor, "fromMe");
          final int _cursorIndexOfTimestamp = CursorUtil.getColumnIndexOrThrow(_cursor, "timestamp");
          final int _cursorIndexOfText = CursorUtil.getColumnIndexOrThrow(_cursor, "text");
          final int _cursorIndexOfMediaType = CursorUtil.getColumnIndexOrThrow(_cursor, "mediaType");
          final int _cursorIndexOfMimetype = CursorUtil.getColumnIndexOrThrow(_cursor, "mimetype");
          final int _cursorIndexOfFileName = CursorUtil.getColumnIndexOrThrow(_cursor, "fileName");
          final int _cursorIndexOfLocalMediaPath = CursorUtil.getColumnIndexOrThrow(_cursor, "localMediaPath");
          final int _cursorIndexOfRawMediaJson = CursorUtil.getColumnIndexOrThrow(_cursor, "rawMediaJson");
          final int _cursorIndexOfQuotedId = CursorUtil.getColumnIndexOrThrow(_cursor, "quotedId");
          final int _cursorIndexOfQuotedText = CursorUtil.getColumnIndexOrThrow(_cursor, "quotedText");
          final int _cursorIndexOfStatus = CursorUtil.getColumnIndexOrThrow(_cursor, "status");
          final int _cursorIndexOfIsDeleted = CursorUtil.getColumnIndexOrThrow(_cursor, "isDeleted");
          final int _cursorIndexOfIsRecoveredByGhost = CursorUtil.getColumnIndexOrThrow(_cursor, "isRecoveredByGhost");
          final int _cursorIndexOfIsViewOnce = CursorUtil.getColumnIndexOrThrow(_cursor, "isViewOnce");
          final int _cursorIndexOfIsViewOnceRevealed = CursorUtil.getColumnIndexOrThrow(_cursor, "isViewOnceRevealed");
          final List<MessageEntity> _result = new ArrayList<MessageEntity>(_cursor.getCount());
          while (_cursor.moveToNext()) {
            final MessageEntity _item;
            final String _tmpId;
            _tmpId = _cursor.getString(_cursorIndexOfId);
            final String _tmpChatJid;
            _tmpChatJid = _cursor.getString(_cursorIndexOfChatJid);
            final String _tmpSenderJid;
            _tmpSenderJid = _cursor.getString(_cursorIndexOfSenderJid);
            final String _tmpSenderName;
            _tmpSenderName = _cursor.getString(_cursorIndexOfSenderName);
            final boolean _tmpFromMe;
            final int _tmp;
            _tmp = _cursor.getInt(_cursorIndexOfFromMe);
            _tmpFromMe = _tmp != 0;
            final long _tmpTimestamp;
            _tmpTimestamp = _cursor.getLong(_cursorIndexOfTimestamp);
            final String _tmpText;
            _tmpText = _cursor.getString(_cursorIndexOfText);
            final String _tmpMediaType;
            if (_cursor.isNull(_cursorIndexOfMediaType)) {
              _tmpMediaType = null;
            } else {
              _tmpMediaType = _cursor.getString(_cursorIndexOfMediaType);
            }
            final String _tmpMimetype;
            if (_cursor.isNull(_cursorIndexOfMimetype)) {
              _tmpMimetype = null;
            } else {
              _tmpMimetype = _cursor.getString(_cursorIndexOfMimetype);
            }
            final String _tmpFileName;
            if (_cursor.isNull(_cursorIndexOfFileName)) {
              _tmpFileName = null;
            } else {
              _tmpFileName = _cursor.getString(_cursorIndexOfFileName);
            }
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
            final String _tmpQuotedId;
            if (_cursor.isNull(_cursorIndexOfQuotedId)) {
              _tmpQuotedId = null;
            } else {
              _tmpQuotedId = _cursor.getString(_cursorIndexOfQuotedId);
            }
            final String _tmpQuotedText;
            if (_cursor.isNull(_cursorIndexOfQuotedText)) {
              _tmpQuotedText = null;
            } else {
              _tmpQuotedText = _cursor.getString(_cursorIndexOfQuotedText);
            }
            final int _tmpStatus;
            _tmpStatus = _cursor.getInt(_cursorIndexOfStatus);
            final boolean _tmpIsDeleted;
            final int _tmp_1;
            _tmp_1 = _cursor.getInt(_cursorIndexOfIsDeleted);
            _tmpIsDeleted = _tmp_1 != 0;
            final boolean _tmpIsRecoveredByGhost;
            final int _tmp_2;
            _tmp_2 = _cursor.getInt(_cursorIndexOfIsRecoveredByGhost);
            _tmpIsRecoveredByGhost = _tmp_2 != 0;
            final boolean _tmpIsViewOnce;
            final int _tmp_3;
            _tmp_3 = _cursor.getInt(_cursorIndexOfIsViewOnce);
            _tmpIsViewOnce = _tmp_3 != 0;
            final boolean _tmpIsViewOnceRevealed;
            final int _tmp_4;
            _tmp_4 = _cursor.getInt(_cursorIndexOfIsViewOnceRevealed);
            _tmpIsViewOnceRevealed = _tmp_4 != 0;
            _item = new MessageEntity(_tmpId,_tmpChatJid,_tmpSenderJid,_tmpSenderName,_tmpFromMe,_tmpTimestamp,_tmpText,_tmpMediaType,_tmpMimetype,_tmpFileName,_tmpLocalMediaPath,_tmpRawMediaJson,_tmpQuotedId,_tmpQuotedText,_tmpStatus,_tmpIsDeleted,_tmpIsRecoveredByGhost,_tmpIsViewOnce,_tmpIsViewOnceRevealed);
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

  @Override
  public Object getById(final String id, final Continuation<? super MessageEntity> $completion) {
    final String _sql = "SELECT * FROM messages WHERE id = ? LIMIT 1";
    final RoomSQLiteQuery _statement = RoomSQLiteQuery.acquire(_sql, 1);
    int _argIndex = 1;
    _statement.bindString(_argIndex, id);
    final CancellationSignal _cancellationSignal = DBUtil.createCancellationSignal();
    return CoroutinesRoom.execute(__db, false, _cancellationSignal, new Callable<MessageEntity>() {
      @Override
      @Nullable
      public MessageEntity call() throws Exception {
        final Cursor _cursor = DBUtil.query(__db, _statement, false, null);
        try {
          final int _cursorIndexOfId = CursorUtil.getColumnIndexOrThrow(_cursor, "id");
          final int _cursorIndexOfChatJid = CursorUtil.getColumnIndexOrThrow(_cursor, "chatJid");
          final int _cursorIndexOfSenderJid = CursorUtil.getColumnIndexOrThrow(_cursor, "senderJid");
          final int _cursorIndexOfSenderName = CursorUtil.getColumnIndexOrThrow(_cursor, "senderName");
          final int _cursorIndexOfFromMe = CursorUtil.getColumnIndexOrThrow(_cursor, "fromMe");
          final int _cursorIndexOfTimestamp = CursorUtil.getColumnIndexOrThrow(_cursor, "timestamp");
          final int _cursorIndexOfText = CursorUtil.getColumnIndexOrThrow(_cursor, "text");
          final int _cursorIndexOfMediaType = CursorUtil.getColumnIndexOrThrow(_cursor, "mediaType");
          final int _cursorIndexOfMimetype = CursorUtil.getColumnIndexOrThrow(_cursor, "mimetype");
          final int _cursorIndexOfFileName = CursorUtil.getColumnIndexOrThrow(_cursor, "fileName");
          final int _cursorIndexOfLocalMediaPath = CursorUtil.getColumnIndexOrThrow(_cursor, "localMediaPath");
          final int _cursorIndexOfRawMediaJson = CursorUtil.getColumnIndexOrThrow(_cursor, "rawMediaJson");
          final int _cursorIndexOfQuotedId = CursorUtil.getColumnIndexOrThrow(_cursor, "quotedId");
          final int _cursorIndexOfQuotedText = CursorUtil.getColumnIndexOrThrow(_cursor, "quotedText");
          final int _cursorIndexOfStatus = CursorUtil.getColumnIndexOrThrow(_cursor, "status");
          final int _cursorIndexOfIsDeleted = CursorUtil.getColumnIndexOrThrow(_cursor, "isDeleted");
          final int _cursorIndexOfIsRecoveredByGhost = CursorUtil.getColumnIndexOrThrow(_cursor, "isRecoveredByGhost");
          final int _cursorIndexOfIsViewOnce = CursorUtil.getColumnIndexOrThrow(_cursor, "isViewOnce");
          final int _cursorIndexOfIsViewOnceRevealed = CursorUtil.getColumnIndexOrThrow(_cursor, "isViewOnceRevealed");
          final MessageEntity _result;
          if (_cursor.moveToFirst()) {
            final String _tmpId;
            _tmpId = _cursor.getString(_cursorIndexOfId);
            final String _tmpChatJid;
            _tmpChatJid = _cursor.getString(_cursorIndexOfChatJid);
            final String _tmpSenderJid;
            _tmpSenderJid = _cursor.getString(_cursorIndexOfSenderJid);
            final String _tmpSenderName;
            _tmpSenderName = _cursor.getString(_cursorIndexOfSenderName);
            final boolean _tmpFromMe;
            final int _tmp;
            _tmp = _cursor.getInt(_cursorIndexOfFromMe);
            _tmpFromMe = _tmp != 0;
            final long _tmpTimestamp;
            _tmpTimestamp = _cursor.getLong(_cursorIndexOfTimestamp);
            final String _tmpText;
            _tmpText = _cursor.getString(_cursorIndexOfText);
            final String _tmpMediaType;
            if (_cursor.isNull(_cursorIndexOfMediaType)) {
              _tmpMediaType = null;
            } else {
              _tmpMediaType = _cursor.getString(_cursorIndexOfMediaType);
            }
            final String _tmpMimetype;
            if (_cursor.isNull(_cursorIndexOfMimetype)) {
              _tmpMimetype = null;
            } else {
              _tmpMimetype = _cursor.getString(_cursorIndexOfMimetype);
            }
            final String _tmpFileName;
            if (_cursor.isNull(_cursorIndexOfFileName)) {
              _tmpFileName = null;
            } else {
              _tmpFileName = _cursor.getString(_cursorIndexOfFileName);
            }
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
            final String _tmpQuotedId;
            if (_cursor.isNull(_cursorIndexOfQuotedId)) {
              _tmpQuotedId = null;
            } else {
              _tmpQuotedId = _cursor.getString(_cursorIndexOfQuotedId);
            }
            final String _tmpQuotedText;
            if (_cursor.isNull(_cursorIndexOfQuotedText)) {
              _tmpQuotedText = null;
            } else {
              _tmpQuotedText = _cursor.getString(_cursorIndexOfQuotedText);
            }
            final int _tmpStatus;
            _tmpStatus = _cursor.getInt(_cursorIndexOfStatus);
            final boolean _tmpIsDeleted;
            final int _tmp_1;
            _tmp_1 = _cursor.getInt(_cursorIndexOfIsDeleted);
            _tmpIsDeleted = _tmp_1 != 0;
            final boolean _tmpIsRecoveredByGhost;
            final int _tmp_2;
            _tmp_2 = _cursor.getInt(_cursorIndexOfIsRecoveredByGhost);
            _tmpIsRecoveredByGhost = _tmp_2 != 0;
            final boolean _tmpIsViewOnce;
            final int _tmp_3;
            _tmp_3 = _cursor.getInt(_cursorIndexOfIsViewOnce);
            _tmpIsViewOnce = _tmp_3 != 0;
            final boolean _tmpIsViewOnceRevealed;
            final int _tmp_4;
            _tmp_4 = _cursor.getInt(_cursorIndexOfIsViewOnceRevealed);
            _tmpIsViewOnceRevealed = _tmp_4 != 0;
            _result = new MessageEntity(_tmpId,_tmpChatJid,_tmpSenderJid,_tmpSenderName,_tmpFromMe,_tmpTimestamp,_tmpText,_tmpMediaType,_tmpMimetype,_tmpFileName,_tmpLocalMediaPath,_tmpRawMediaJson,_tmpQuotedId,_tmpQuotedText,_tmpStatus,_tmpIsDeleted,_tmpIsRecoveredByGhost,_tmpIsViewOnce,_tmpIsViewOnceRevealed);
          } else {
            _result = null;
          }
          return _result;
        } finally {
          _cursor.close();
          _statement.release();
        }
      }
    }, $completion);
  }

  @NonNull
  public static List<Class<?>> getRequiredConverters() {
    return Collections.emptyList();
  }
}
