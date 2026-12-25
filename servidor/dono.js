/** O dono do app: quem entrou com o e-mail do segredo DONO, já confirmado. `cracha` vem conferido de servidor/app.js. */
export const ehDono = (env, { email, email_verified: confirmado }) => !!env.DONO && confirmado === true && String(email).toLowerCase() === env.DONO.trim().toLowerCase();
