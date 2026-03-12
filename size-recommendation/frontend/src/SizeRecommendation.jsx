import { useState } from "react";

function SizeRecommendation() {

  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [size, setSize] = useState("");

  const getSize = async () => {

    const res = await fetch("http://localhost:5000/size", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ height, weight }),
    });

    const data = await res.json();

    setSize(data.size);
  };

  return (
    <div>

      <h2>Find Your Size</h2>

      <input
        type="number"
        placeholder="Height (cm)"
        onChange={(e) => setHeight(e.target.value)}
      />

      <br /><br />

      <input
        type="number"
        placeholder="Weight (kg)"
        onChange={(e) => setWeight(e.target.value)}
      />

      <br /><br />

      <button onClick={getSize}>
        Get Size
      </button>

      <h3>Recommended Size: {size}</h3>

    </div>
  );
}

export default SizeRecommendation;