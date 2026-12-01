// Tailwind v3 config for public/landing-page.html (static page outside the React app).
// The page previously used the Tailwind Play CDN at runtime; its CSS is now pre-built:
//   npm run build:landing-css   -> public/landing-page.css (commit the result)
module.exports = {
  content: ["./public/landing-page.html"],
  theme: { extend: {} },
  plugins: [],
};
