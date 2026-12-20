-- Somente em PostgreSQL de teste vazio. A preparação e as verificações são revertidas.
\set ON_ERROR_STOP on
BEGIN;
CREATE SCHEMA media;
CREATE TABLE media.user_tracked_media (
    id varchar(255) PRIMARY KEY, user_id varchar(64) NOT NULL, tmdb_id varchar(64) NOT NULL,
    media_type varchar(16) NOT NULL, title varchar(255), poster_path varchar(512),
    status varchar(64), updated_at timestamp,
    CONSTRAINT uq_user_tracked_media UNIQUE (user_id, tmdb_id)
);
INSERT INTO media.user_tracked_media VALUES ('a','7','42','MOVIE','Filme',NULL,'PLAN_TO_WATCH',now());
\ir ../../main/resources/db/init-schemas.sql
INSERT INTO media.user_tracked_media VALUES ('b','7','42','SERIES','Série',NULL,'COMPLETED',now());
INSERT INTO media.user_tracked_media VALUES ('c','8','42','SERIES','Série',NULL,'WATCHING',now());
\ir ../../main/resources/db/init-schemas.sql
INSERT INTO media.user_tracked_media (id,user_id,tmdb_id,media_type) VALUES ('d','7','42','MOVIE') ON CONFLICT DO NOTHING;
DO $$
BEGIN
    IF (SELECT count(*) FROM media.user_tracked_media) <> 3 OR
       (SELECT count(*) FROM media.user_tracked_media WHERE id='a' AND title='Filme') <> 1 THEN
        RAISE EXCEPTION 'Chave ou dados incorretos após a migração';
    END IF;
END $$;
ROLLBACK;
