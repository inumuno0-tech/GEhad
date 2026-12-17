export function download(title, lines) {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  const c = canvas.getContext("2d");
  c.font = "bold 44px sans-serif";
  const rows = [];
  for (const text of lines) {
    let row = "";
    for (const ch of text) {
      if (c.measureText(row + ch).width > 910) {
        rows.push(row);
        row = "";
      }
      row += ch;
    }
    rows.push(row);
  }
  canvas.height = 450 + rows.length * 80;
  c.fillStyle = "#10493e";
  c.fillRect(0, 0, 1080, canvas.height);
  c.fillStyle = "#9af4cb";
  c.font = "bold 44px sans-serif";
  c.fillText("債見  /  帳清了，才能說再見", 80, 110);
  c.fillStyle = "#fff9eb";
  c.font = "bold 68px sans-serif";
  c.fillText(title, 80, 240, 920);
  c.font = "bold 44px sans-serif";
  rows.forEach((s, i) => c.fillText(s, 80, 360 + i * 80));
  c.fillStyle = "#ff9975";
  c.beginPath();
  c.arc(950, 95, 42, 0, 7);
  c.fill();
  const link = document.createElement("a");
  link.href = canvas.toDataURL();
  link.download = "債見.png";
  link.click();
}
