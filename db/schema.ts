import { sqliteTable as table, text as t, integer as i } from 'drizzle-orm/sqlite-core';
const id = () => t('id').primaryKey();
const spec = () => ({
  title:t('title').notNull(), start:t('start').notNull(), end:t('end').notNull(),
  priority:t('priority').notNull(), goal:t('goal').notNull(), minutes:i('minutes').notNull()
});
export const plans=table('plans',{id:id(), ...spec(), revision:i('revision').notNull(), created:t('created').notNull()});
const parent=()=>t('plan').notNull().references(()=>plans.id);
export const versions=table('versions',{id:id(), plan:parent(), ...spec(), revision:i('revision').notNull(), saved:t('saved').notNull()});
export const tasks=table('tasks',{id:id(),plan:parent(),title:t('title').notNull(),due:t('due').notNull(),
 priority:t('priority').notNull(),tag:t('tag').notNull(),minutes:i('minutes').notNull(),
 created:t('created').notNull(),deleted:t('deleted')});
export const completions=table('completions',{task:t('task').primaryKey().references(()=>tasks.id),finished:t('finished').notNull()});
export const logs=table('logs',{id:id(), task:t('task').notNull().references(()=>tasks.id),start:t('start').notNull(),
 end:t('end').notNull(),minutes:i('minutes').notNull(),block:t('block').notNull(),note:t('note').notNull()});
export const reviews=table('reviews',{id:id(),plan:parent(),next:t('next').notNull().unique().references(()=>plans.id),
 improvement:t('improvement').notNull(),summary:t('summary').notNull(),saved:t('saved').notNull()});
export const accounts=table('accounts',{id:id(),handle:t('handle').notNull().unique(),verifier:t('verifier').notNull(),diary:t('diary').notNull(),rev:i('rev').notNull(),created:t('created').notNull()});
export const sessions=table('sessions',{digest:t('digest').primaryKey(),owner:t('owner').notNull().references(()=>accounts.id,{onDelete:'cascade'}),expires:i('expires').notNull()});
export const limits=table('limits',{bucket:t('bucket').primaryKey(),count:i('count').notNull(),expires:i('expires').notNull()});
