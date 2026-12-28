import { api, type Link } from "./api";
import { markSeen } from "./seen";

export function visit(link: Link) {
  markSeen(link.id);
  // `keepalive` lets it finish even if the browser moves on. A lost click isn't worth an error.
  api
    .POST("/api/links/{id}/clicks", { params: { path: { id: link.id } }, keepalive: true })
    .catch(() => undefined);
}
