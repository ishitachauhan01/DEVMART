const mongoose = require("mongoose");

const ProductSchema = new mongoose.Schema({
  name: String,
  category: String,
  buyPrice: Number,
  rentPrice: Number,
  description: String,
  imageUrl: String
});

module.exports = mongoose.model("Product", ProductSchema);