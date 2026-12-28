-- Après avoir créé le compte (Authentication > Users > Add user), autorisez-le :
insert into public.adedom_intervenants (user_id)
select id from auth.users where email = 'prenom.nom@exemple.fr';
