const PORT = Number(process.env.PORT) || 10000;

app.listen(PORT, "0.0.0.0", () => {
  console.log("================================");
  console.log("NICOLA TESLA AI SERVER STARTED");
  console.log("Port:", PORT);
  console.log("Website:", process.env.SITE_URL || "https://kakoulouai.com");
  console.log("================================");
});
