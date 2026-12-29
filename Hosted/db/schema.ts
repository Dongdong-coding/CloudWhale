import {sqliteTable,text,integer,index} from "drizzle-orm/sqlite-core";
export const raceRooms=sqliteTable("race_rooms",{
  code:text("code").primaryKey(),
  state:text("state").notNull(),
  rev:integer("rev").notNull(),
  expires:integer("expires").notNull()
},t=>[index("race_expiry").on(t.expires)]);
export const pilots=sqliteTable('pilots',{
  uid:text('uid').primaryKey(),login:text('login').notNull().unique(), pass:text('pass').notNull(),nick:text('nick').notNull().unique()
});
export const sessions=sqliteTable('sessions',{
  digest:text('digest').primaryKey(),uid:text('uid').notNull().references(()=>pilots.uid,{onDelete:'cascade'}),expires:integer('expires').notNull()
});
export const runs=sqliteTable('runs',{
  uid:text('uid').notNull().references(()=>pilots.uid,{onDelete:'cascade'}), race:text('race').primaryKey(),
  hero:text('hero').notNull(),mode:text('mode').notNull(),since:integer('since').notNull(),
  meters:integer('meters'),points:integer('points'),stars:integer('stars'),place:integer('place'),xp:integer('xp')
},t=>[index('recent_runs').on(t.uid,t.since)]);
export const limit=sqliteTable('attempts',{tag:text('tag').primaryKey(),n:integer('n').notNull(),until:integer('until').notNull()});
