// controller/order.controller.js
import mongoose from "mongoose";
import Order from "../models/order.model.js";
import Product from "../models/product.model.js";

// Place order COD: /api/order/cod
export const placeOrderCOD = async (req, res) => {
  try {
    const userId = req.user; // ensure your auth middleware sets this
    const { items, address } = req.body;

    // Basic validation
    if (!address || !items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: "Invalid order details", success: false });
    }

    // Debug log incoming items (helps locate bad ids)
    console.log("placeOrderCOD incoming items:", JSON.stringify(items));

    // Calculate amount safely (no async reduce)
    let amount = 0;

    for (const item of items) {
      if (!item || !item.product) {
        return res.status(400).json({ message: "Each item must include a product id", success: false });
      }

      const prodId = item.product;

      // Validate product id to avoid CastError
      if (!mongoose.Types.ObjectId.isValid(prodId)) {
        console.warn("Invalid product id provided:", prodId);
        return res.status(400).json({ message: `Invalid product id: ${prodId}`, success: false });
      }

      const product = await Product.findById(prodId);
      if (!product) {
        return res.status(404).json({ message: `Product not found: ${prodId}`, success: false });
      }

      const qty = Number(item.quantity) || 0;
      if (qty <= 0) {
        return res.status(400).json({ message: `Invalid quantity for product ${prodId}`, success: false });
      }

      const price = Number(product.offerPrice ?? product.price ?? 0);
      amount += price * qty;
    }

    // Add tax charge 2% (rounded down)
    amount += Math.floor((amount * 2) / 100);

    await Order.create({
      userId,
      items,
      address,
      amount,
      paymentType: "COD",
      isPaid: false,
    });

    return res.status(201).json({ message: "Order placed successfully", success: true });
  } catch (error) {
    console.error("placeOrderCOD error:", error);
    return res.status(500).json({ message: "Internal Server Error", success: false });
  }
};

// order details for individual user : /api/order/user
export const getUserOrders = async (req, res) => {
  try {
    const userId = req.user;
    const orders = await Order.find({
      userId,
      $or: [{ paymentType: "COD" }, { isPaid: true }],
    })
      .populate("items.product")
      .populate("address")
      .sort({ createdAt: -1 });

    return res.status(200).json({ success: true, orders });
  } catch (error) {
    console.error("getUserOrders error:", error);
    return res.status(500).json({ message: "Internal Server Error" });
  }
};

// get all orders for admin : /api/order/all
export const getAllOrders = async (req, res) => {
  try {
    const orders = await Order.find({
      $or: [{ paymentType: "COD" }, { isPaid: true }],
    })
      .populate("items.product")
      .populate("address")
      .sort({ createdAt: -1 });

    return res.status(200).json({ success: true, orders });
  } catch (error) {
    console.error("getAllOrders error:", error);
    return res.status(500).json({ message: "Internal Server Error" });
  }
};
