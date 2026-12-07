import { Heart, Send, Trash2 } from "lucide-react";
import { useState } from "react";
import { formatRelative } from "../../lib/util";
import { navigate } from "../../lib/router";
import { addComment, authorOf, commentsFor, deleteComment, toggleLikeComment, usePlatform } from "../../platform/store";
import { UserAvatar } from "./parts";

export function Comments({ storyId, chapterId, title = "Comentarios" }: { storyId: string; chapterId: string | null; title?: string }) {
  const state = usePlatform();
  const list = commentsFor(storyId, chapterId, state);
  const [text, setText] = useState("");
  const me = state.account;
  return (
    <section className="comments">
      <div className="section-title">
        {title} <span className="faint">{list.length}</span>
      </div>
      {me ? (
        <form
          className="comment-box"
          onSubmit={(e) => {
            e.preventDefault();
            if (addComment(storyId, chapterId, text)) setText("");
          }}
        >
          <UserAvatar avatar={me.avatar} color={me.color} size={34} />
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Escribe un comentario…" maxLength={1000} />
          <button type="submit" aria-label="Publicar" disabled={!text.trim()}>
            <Send size={18} />
          </button>
        </form>
      ) : (
        <button className="btn btn-outline btn-block" onClick={() => navigate({ name: "me" })}>
          Crea tu cuenta para comentar
        </button>
      )}
      <div className="comment-list">
        {list.map((c) => {
          const a = authorOf(c.authorId, state);
          const liked = state.likedComments.includes(c.id);
          const mine = c.authorId === me?.id;
          return (
            <div key={c.id} className="comment">
              <button className="comment-av" onClick={() => !mine && navigate({ name: "author", id: c.authorId })}>
                <UserAvatar avatar={a?.avatar ?? "user"} color={a?.color ?? "#888"} size={34} />
              </button>
              <div className="comment-body">
                <div className="comment-head">
                  <b>{a?.name ?? "Lector"}</b> <span className="faint">· {formatRelative(c.at)}</span>
                </div>
                <p>{c.text}</p>
                <div className="comment-actions">
                  <button className={liked ? "on" : ""} onClick={() => toggleLikeComment(c.id)}>
                    <Heart size={14} fill={liked ? "currentColor" : "none"} /> {c.likes + (liked ? 1 : 0)}
                  </button>
                  {mine && (
                    <button onClick={() => deleteComment(c.id)} aria-label="Borrar comentario">
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
        {!list.length && <p className="faint">Sé la primera persona en comentar.</p>}
      </div>
    </section>
  );
}
