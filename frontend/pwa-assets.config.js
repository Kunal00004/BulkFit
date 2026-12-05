export default {
  preset: {
    transparent: {
      sizes: [64, 192, 512],
      favicons: [[48, "favicon.ico"]],
      padding: 0,
      resizeOptions: {
        background: "#0F172A",
      },
    },
    maskable: {
      sizes: [512],
      padding: 0.12,
      resizeOptions: {
        background: "#0F172A",
      },
    },
    apple: {
      sizes: [180],
      padding: 0.08,
      resizeOptions: {
        background: "#0F172A",
      },
    },
  },
  images: ["public/icon.svg"],
};