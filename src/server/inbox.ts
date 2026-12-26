import type { Db } from "./db";
import type { Actor } from "./core";
const WHERE = "n.hotel_id is not distinct from $1::uuid and (n.permission is null or n.permission = any($2))";
export const unreadCount = async (q: Db, a: Actor) =>
  (await q.one(`select count(*) n from notifications n where ${WHERE} and not exists (select 1 from notification_reads r where r.notification_id=n.id and r.user_id=$3)`, [a.hotelId, [...a.perms], a.userId])).n as number;
export const listNotices = (q: Db, a: Actor, limit = 60) =>
  q.query(`select n.*, (r.user_id is not null) is_read from notifications n left join notification_reads r on r.notification_id=n.id and r.user_id=$3 where ${WHERE} order by n.id desc limit ${limit}`, [a.hotelId, [...a.perms], a.userId]);
