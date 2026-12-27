// Run once as the owner of a new isolated game database.
import fs from 'node:fs/promises';
import {Client} from 'pg';
const db=new Client();
await db.connect();
try {
 await db.query('begin');
 await db.query(`do $$ begin
 if to_regclass('public.online_characters') is not null or to_regnamespace('auth') is not null then raise exception 'Requires an empty database';end if;
 end $$;
 create schema auth;
 create table auth.users(id uuid primary key);
 create function auth.uid()returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create function auth.jwt()returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}')$$;
 grant usage on schema auth to authenticated;
 revoke create on schema public from public;`);
 const dir=new URL('../supabase/migrations/',import.meta.url);
 const files=(await fs.readdir(dir)).filter(f=>/_(online|town_equipment)_.*\.sql$/.test(f)).sort();
 for(const file of files){
   try{await db.query((await fs.readFile(new URL(file,dir),'utf8')).replace(/(?:^\s*begin;|\bcommit;)\s*$/gim,''))}
   catch(e){throw Error(file+' '+e.message+' '+(e.detail||''))}
 }
 await db.query((await fs.readFile(new URL('./towns.sql',import.meta.url),'utf8')).replace(/(?:^\s*begin;|\bcommit;)\s*$/gim,''));
 await db.query((await fs.readFile(new URL('./aquabelle.sql',import.meta.url),'utf8')).replace(/(?:^\s*begin;|\bcommit;)\s*$/gim,''));
 await db.query((await fs.readFile(new URL('./aquabelle-market.sql',import.meta.url),'utf8')).replace(/(?:^\s*begin;|\bcommit;)\s*$/gim,''));
 await db.query((await fs.readFile(new URL('./town-layouts.sql',import.meta.url),'utf8')).replace(/(?:^\s*begin;|\bcommit;)\s*$/gim,''));
 await db.query((await fs.readFile(new URL('./adventure-refresh.sql',import.meta.url),'utf8')).replace(/(?:^\s*begin;|\bcommit;)\s*$/gim,''));
 await db.query((await fs.readFile(new URL('./party-passage.sql',import.meta.url),'utf8')).replace(/(?:^\s*begin;|\bcommit;)\s*$/gim,''));
 await db.query((await fs.readFile(new URL('./villages.sql',import.meta.url),'utf8')).replace(/(?:^\s*begin;|\bcommit;)\s*$/gim,''));
 await db.query((await fs.readFile(new URL('./cooldown.sql',import.meta.url),'utf8')).replace(/(?:^\s*begin;|\bcommit;)\s*$/gim,''));
 await db.query((await fs.readFile(new URL('./village-expansion.sql',import.meta.url),'utf8')).replace(/(?:^\s*begin;|\bcommit;)\s*$/gim,''));
 await db.query((await fs.readFile(new URL('./ramil.sql',import.meta.url),'utf8')).replace(/(?:^\s*begin;|\bcommit;)\s*$/gim,''));
 await db.query((await fs.readFile(new URL('./jelly-split.sql',import.meta.url),'utf8')).replace(/(?:^\s*begin;|\bcommit;)\s*$/gim,''));
 await db.query((await fs.readFile(new URL('./attack-motion.sql',import.meta.url),'utf8')).replace(/(?:^\s*begin;|\bcommit;)\s*$/gim,''));
 await db.query((await fs.readFile(new URL('./entry-rock.sql',import.meta.url),'utf8')).replace(/(?:^\s*begin;|\bcommit;)\s*$/gim,''));
 await db.query((await fs.readFile(new URL('./entry-rock-owner.sql',import.meta.url),'utf8')).replace(/(?:^\s*begin;|\bcommit;)\s*$/gim,''));
 await db.query((await fs.readFile(new URL('./combat-pace.sql',import.meta.url),'utf8')).replace(/(?:^\s*begin;|\bcommit;)\s*$/gim,''));
 await db.query((await fs.readFile(new URL('./stone-hall.sql',import.meta.url),'utf8')).replace(/(?:^\s*begin;|\bcommit;)\s*$/gim,''));
 await db.query((await fs.readFile(new URL('./entry-camp.sql',import.meta.url),'utf8')).replace(/(?:^\s*begin;|\bcommit;)\s*$/gim,''));
 await db.query((await fs.readFile(new URL('./mastery.sql',import.meta.url),'utf8')).replace(/(?:^\s*begin;|\bcommit;)\s*$/gim,''));
 await db.query((await fs.readFile(new URL('./six-book.sql',import.meta.url),'utf8')).replace(/(?:^\s*begin;|\bcommit;)\s*$/gim,''));
 await db.query((await fs.readFile(new URL('./six-combat.sql',import.meta.url),'utf8')).replace(/(?:^\s*begin;|\bcommit;)\s*$/gim,''));
 await db.query((await fs.readFile(new URL('./common-skills.sql',import.meta.url),'utf8')).replace(/(?:^\s*begin;|\bcommit;)\s*$/gim,''));
 await db.query((await fs.readFile(new URL('./skill-books.sql',import.meta.url),'utf8')).replace(/(?:^\s*begin;|\bcommit;)\s*$/gim,''));
 await db.query((await fs.readFile(new URL('./open-skills.sql',import.meta.url),'utf8')).replace(/(?:^\s*begin;|\bcommit;)\s*$/gim,''));
 await db.query((await fs.readFile(new URL('./skill-drink.sql',import.meta.url),'utf8')).replace(/(?:^\s*begin;|\bcommit;)\s*$/gim,''));
 await db.query((await fs.readFile(new URL('./skill-aim.sql',import.meta.url),'utf8')).replace(/(?:^\s*begin;|\bcommit;)\s*$/gim,''));
 await db.query((await fs.readFile(new URL('./arc-slash.sql',import.meta.url),'utf8')).replace(/(?:^\s*begin;|\bcommit;)\s*$/gim,''));
 await db.query((await fs.readFile(new URL('./arsenal.sql',import.meta.url),'utf8')).replace(/(?:^\s*begin;|\bcommit;)\s*$/gim,''));
 await db.query(`
 grant usage on schema auth to zero_gateway;
 grant insert(id) on auth.users to zero_gateway;`);
 await db.query('commit');
 console.log('Installed',files.length,'game migrations');
} catch(e){await db.query('rollback');console.error(e.message);process.exitCode=1}finally{await db.end()}
