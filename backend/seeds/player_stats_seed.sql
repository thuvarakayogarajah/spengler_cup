--
-- PostgreSQL database dump
--

\restrict NjQTsQbfPhioahTIQsFcYtw826Mmg9VvHMjg7aJp5x7ue0QXm2YZTKO8nAr1iMI

-- Dumped from database version 16.15 (Debian 16.15-1.pgdg13+2)
-- Dumped by pg_dump version 16.15 (Debian 16.15-1.pgdg13+2)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Data for Name: player_stats; Type: TABLE DATA; Schema: public; Owner: fan_quest
--

INSERT INTO public.player_stats (player_id, full_name, jersey_number, team_name, shot_attempts, shots_on_goal, goals, assists, points, xg_total) VALUES ('345038', 'Adam Tambellini', 19, 'HC Davos', 4, 3, 2, 1, 3, 0.253);
INSERT INTO public.player_stats (player_id, full_name, jersey_number, team_name, shot_attempts, shots_on_goal, goals, assists, points, xg_total) VALUES ('143575', 'Enzo Corvi', 70, 'HC Davos', 2, 1, 1, 2, 3, 0.211);
INSERT INTO public.player_stats (player_id, full_name, jersey_number, team_name, shot_attempts, shots_on_goal, goals, assists, points, xg_total) VALUES ('888057610', 'Aiden Fink', 18, 'U.S. Collegiate Selects', 8, 5, 1, 1, 2, 0.526);
INSERT INTO public.player_stats (player_id, full_name, jersey_number, team_name, shot_attempts, shots_on_goal, goals, assists, points, xg_total) VALUES ('888057616', 'Ryan Walsh', 21, 'U.S. Collegiate Selects', 4, 3, 1, 1, 2, 0.481);
INSERT INTO public.player_stats (player_id, full_name, jersey_number, team_name, shot_attempts, shots_on_goal, goals, assists, points, xg_total) VALUES ('346405', 'Filip Zadina', 18, 'HC Davos', 10, 5, 1, 1, 2, 0.153);
INSERT INTO public.player_stats (player_id, full_name, jersey_number, team_name, shot_attempts, shots_on_goal, goals, assists, points, xg_total) VALUES ('337830', 'Matej Stransky', 44, 'HC Davos', 5, 2, 1, 0, 1, 0.629);
INSERT INTO public.player_stats (player_id, full_name, jersey_number, team_name, shot_attempts, shots_on_goal, goals, assists, points, xg_total) VALUES ('347698', 'Rasmus Asplund', 74, 'HC Davos', 4, 2, 1, 0, 1, 0.414);
INSERT INTO public.player_stats (player_id, full_name, jersey_number, team_name, shot_attempts, shots_on_goal, goals, assists, points, xg_total) VALUES ('153736', 'Lukas Frick', 38, 'HC Davos', 4, 1, 0, 1, 1, 0.304);
INSERT INTO public.player_stats (player_id, full_name, jersey_number, team_name, shot_attempts, shots_on_goal, goals, assists, points, xg_total) VALUES ('888057612', 'Jack Musa', 9, 'U.S. Collegiate Selects', 2, 1, 1, 0, 1, 0.264);
INSERT INTO public.player_stats (player_id, full_name, jersey_number, team_name, shot_attempts, shots_on_goal, goals, assists, points, xg_total) VALUES ('340162', 'Klas Dahlbeck', 6, 'HC Davos', 7, 2, 0, 1, 1, 0.115);
INSERT INTO public.player_stats (player_id, full_name, jersey_number, team_name, shot_attempts, shots_on_goal, goals, assists, points, xg_total) VALUES ('888057601', 'Eric Pohlkamp', 23, 'U.S. Collegiate Selects', 3, 1, 0, 1, 1, 0.089);
INSERT INTO public.player_stats (player_id, full_name, jersey_number, team_name, shot_attempts, shots_on_goal, goals, assists, points, xg_total) VALUES ('888057609', 'T.J. Hughes', 13, 'U.S. Collegiate Selects', 1, 0, 0, 1, 1, 0.071);
INSERT INTO public.player_stats (player_id, full_name, jersey_number, team_name, shot_attempts, shots_on_goal, goals, assists, points, xg_total) VALUES ('322236', 'Calle Andersson', 55, 'HC Davos', 4, 2, 0, 1, 1, 0.065);
INSERT INTO public.player_stats (player_id, full_name, jersey_number, team_name, shot_attempts, shots_on_goal, goals, assists, points, xg_total) VALUES ('888057607', 'Cole Knuble', 22, 'U.S. Collegiate Selects', 2, 2, 0, 1, 1, 0.062);
INSERT INTO public.player_stats (player_id, full_name, jersey_number, team_name, shot_attempts, shots_on_goal, goals, assists, points, xg_total) VALUES ('152416', 'Sven Jung', 90, 'HC Davos', 2, 0, 0, 1, 1, 0.041);
INSERT INTO public.player_stats (player_id, full_name, jersey_number, team_name, shot_attempts, shots_on_goal, goals, assists, points, xg_total) VALUES ('888057617', 'Quinn Finley', 19, 'U.S. Collegiate Selects', 3, 2, 0, 0, 0, 0.492);
INSERT INTO public.player_stats (player_id, full_name, jersey_number, team_name, shot_attempts, shots_on_goal, goals, assists, points, xg_total) VALUES ('154648', 'Chris Egli', 96, 'HC Davos', 3, 3, 0, 0, 0, 0.443);
INSERT INTO public.player_stats (player_id, full_name, jersey_number, team_name, shot_attempts, shots_on_goal, goals, assists, points, xg_total) VALUES ('347294', 'Brendan Lemieux', 22, 'HC Davos', 3, 2, 0, 0, 0, 0.402);
INSERT INTO public.player_stats (player_id, full_name, jersey_number, team_name, shot_attempts, shots_on_goal, goals, assists, points, xg_total) VALUES ('308175', 'Nico Gross', 77, 'HC Davos', 4, 2, 0, 0, 0, 0.283);
INSERT INTO public.player_stats (player_id, full_name, jersey_number, team_name, shot_attempts, shots_on_goal, goals, assists, points, xg_total) VALUES ('888057608', 'Danny Nelson', 11, 'U.S. Collegiate Selects', 2, 1, 0, 0, 0, 0.248);
INSERT INTO public.player_stats (player_id, full_name, jersey_number, team_name, shot_attempts, shots_on_goal, goals, assists, points, xg_total) VALUES ('888057611', 'Joey Muldowney', 8, 'U.S. Collegiate Selects', 1, 1, 0, 0, 0, 0.201);
INSERT INTO public.player_stats (player_id, full_name, jersey_number, team_name, shot_attempts, shots_on_goal, goals, assists, points, xg_total) VALUES ('888057614', 'Matt Dimarsico', 14, 'U.S. Collegiate Selects', 5, 2, 0, 0, 0, 0.158);
INSERT INTO public.player_stats (player_id, full_name, jersey_number, team_name, shot_attempts, shots_on_goal, goals, assists, points, xg_total) VALUES ('888057861', 'Leonid Komarov', 47, 'HC Davos', 1, 1, 0, 0, 0, 0.147);
INSERT INTO public.player_stats (player_id, full_name, jersey_number, team_name, shot_attempts, shots_on_goal, goals, assists, points, xg_total) VALUES ('309618', 'Valentin Nussbaumer', 66, 'HC Davos', 4, 2, 0, 0, 0, 0.141);
INSERT INTO public.player_stats (player_id, full_name, jersey_number, team_name, shot_attempts, shots_on_goal, goals, assists, points, xg_total) VALUES ('312365', 'Simon Knak', 36, 'HC Davos', 3, 1, 0, 0, 0, 0.096);
INSERT INTO public.player_stats (player_id, full_name, jersey_number, team_name, shot_attempts, shots_on_goal, goals, assists, points, xg_total) VALUES ('888057602', 'Vincent Borgesi', 44, 'U.S. Collegiate Selects', 2, 2, 0, 0, 0, 0.066);
INSERT INTO public.player_stats (player_id, full_name, jersey_number, team_name, shot_attempts, shots_on_goal, goals, assists, points, xg_total) VALUES ('345037', 'Simon Ryfors', 15, 'HC Davos', 2, 1, 0, 0, 0, 0.063);
INSERT INTO public.player_stats (player_id, full_name, jersey_number, team_name, shot_attempts, shots_on_goal, goals, assists, points, xg_total) VALUES ('312287', 'Davyd Barandun', 57, 'HC Davos', 5, 2, 0, 0, 0, 0.056);
INSERT INTO public.player_stats (player_id, full_name, jersey_number, team_name, shot_attempts, shots_on_goal, goals, assists, points, xg_total) VALUES ('888057599', 'Mac Gadowsky', 5, 'U.S. Collegiate Selects', 1, 0, 0, 0, 0, 0.038);
INSERT INTO public.player_stats (player_id, full_name, jersey_number, team_name, shot_attempts, shots_on_goal, goals, assists, points, xg_total) VALUES ('888057604', 'Gavin McCartthy', 2, 'U.S. Collegiate Selects', 2, 0, 0, 0, 0, 0.037);
INSERT INTO public.player_stats (player_id, full_name, jersey_number, team_name, shot_attempts, shots_on_goal, goals, assists, points, xg_total) VALUES ('310806', 'Enzo Guebey', 12, 'HC Davos', 2, 0, 0, 0, 0, 0.023);
INSERT INTO public.player_stats (player_id, full_name, jersey_number, team_name, shot_attempts, shots_on_goal, goals, assists, points, xg_total) VALUES ('305976', 'Yannick Frehner', 93, 'HC Davos', 1, 0, 0, 0, 0, 0.02);
INSERT INTO public.player_stats (player_id, full_name, jersey_number, team_name, shot_attempts, shots_on_goal, goals, assists, points, xg_total) VALUES ('888057613', 'Zam Plante', 27, 'U.S. Collegiate Selects', 1, 0, 0, 0, 0, 0.017);
INSERT INTO public.player_stats (player_id, full_name, jersey_number, team_name, shot_attempts, shots_on_goal, goals, assists, points, xg_total) VALUES ('888057605', 'Abram Wiebe', 25, 'U.S. Collegiate Selects', 2, 2, 0, 0, 0, 0.016);
INSERT INTO public.player_stats (player_id, full_name, jersey_number, team_name, shot_attempts, shots_on_goal, goals, assists, points, xg_total) VALUES ('888057603', 'Larry Keenan', 17, 'U.S. Collegiate Selects', 2, 1, 0, 0, 0, 0.008);
INSERT INTO public.player_stats (player_id, full_name, jersey_number, team_name, shot_attempts, shots_on_goal, goals, assists, points, xg_total) VALUES ('888057606', 'Charlie Cerrato', 15, 'U.S. Collegiate Selects', 1, 0, 0, 0, 0, 0.004);


--
-- PostgreSQL database dump complete
--

\unrestrict NjQTsQbfPhioahTIQsFcYtw826Mmg9VvHMjg7aJp5x7ue0QXm2YZTKO8nAr1iMI

