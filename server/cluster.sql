-- Fresh isolated cluster only, psql as postgres. Stop on any pre-existing role/database.
\set ON_ERROR_STOP on
begin;
create role anon nologin;
create role authenticated nologin;
create role zero_gateway login noinherit;
create role zero_schema login;
grant authenticated to zero_gateway;
commit;
create database zero owner zero_schema;
revoke all on database zero from public;
grant connect on database zero to zero_gateway;
