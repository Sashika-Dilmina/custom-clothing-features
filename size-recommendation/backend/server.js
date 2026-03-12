const express = require("express");
const cors = require("cors");

const app = express();

app.use(cors());
app.use(express.json());

// Size recommendation API
app.post("/size", (req, res) => {

  const { height, weight } = req.body;

  let size = "M";

  if (height < 165 && weight < 60) {
    size = "S";
  }
  else if (height >= 165 && height < 180) {
    size = "M";
  }
  else if (height >= 180 && weight >= 75) {
    size = "L";
  }
  else if (height >= 185) {
    size = "XL";
  }

  res.json({ size });

});

app.listen(5000, () => {
  console.log("Server running on port 5000");
});