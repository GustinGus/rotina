# Rotina

O app de rotina do Gu e da Bea, fora do Claude.

- **Site:** GitHub Pages (este repositório).
- **Login, dados e fotos:** Supabase (plano grátis). As regras do banco estão em `supabase.sql`.
- `config.js` tem a URL do projeto e a chave *publishable*, que pode ficar pública. Nunca coloque a *secret key* aqui.
- `bridge.js` liga o app ao Supabase; o `index.html` é o mesmo app do Claude com pequenas trocas.
- Dá pra instalar no celular: no Chrome, menu ⋮ → "Instalar app"; no iPhone (Safari), Compartilhar → "Adicionar à Tela de Início".

Supabase: depois que os dois criarem conta, desligue novos cadastros em
Authentication → Sign In / Providers → "Allow new users to sign up".
