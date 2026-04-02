const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");

const app = express();
const Product = require("./models/product");

app.use(cors());
app.use(express.json());

const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const User = require("./models/User");
const SECRET = "studentmarket_secret_2026";

app.post("/signup", async (req, res) => {
  try {
    const { name, email, password } = req.body;
    const exists = await User.findOne({ email });
    if (exists) return res.status(400).json({ error: "Email already registered" });
    const hashed = await bcrypt.hash(password, 10);
    const user = new User({ name, email, password: hashed });
    await user.save();
    const token = jwt.sign({ id: user._id, name: user.name }, SECRET);
    res.json({ token, name: user.name });
  } catch (e) { res.status(500).json({ error: "Server error" }); }
});

app.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ error: "User not found" });
    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(400).json({ error: "Wrong password" });
    const token = jwt.sign({ id: user._id, name: user.name }, SECRET);
    res.json({ token, name: user.name });
  } catch (e) { res.status(500).json({ error: "Server error" }); }
});

// Connect MongoDB
mongoose.connect("mongodb://127.0.0.1:27017/student_market")
  .then(() => console.log("MongoDB connected"))
  .catch(err => console.log(err));

// Test route
app.get("/", (req, res) => {
  res.send("Server running 🚀");
});

// Add product
app.post("/add-product", async (req, res) => {
  const product = new Product(req.body);
  await product.save();
  res.send("Product added");
});

app.delete("/delete-product/:id", async (req, res) => {
  await Product.findByIdAndDelete(req.params.id);
  res.send("Deleted");
});

// Get all products
app.get("/products", async (req, res) => {
  const products = await Product.find();
  res.json(products);
});

// Start server
app.listen(5000, () => {
  console.log("Server running on port 5000 🔥");
});