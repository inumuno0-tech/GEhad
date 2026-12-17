import tailwind from "tailwindcss";
export default {
  css: {
    postcss: { plugins: [tailwind({ content: ["./client/src/*.jsx"] })] },
  },
  server: { proxy: { "/api": "http://localhost:3000" } },
};
