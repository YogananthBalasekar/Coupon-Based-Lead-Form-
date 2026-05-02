import Coupon from '../models/Coupon.js';
import Lead from '../models/Lead.js';

export const validateCoupon = async (req, res) => {
  try {
    const { code, amount, requirementType, email } = req.body;

    if (!code || !amount || !requirementType) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: code, amount, requirementType'
      });
    }
    const numericAmount = Number(amount);
    if (isNaN(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Amount must be a positive number'
      });
    }
    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Email is required for coupon validation'
      });
    }

    const coupon = await Coupon.findOne({ code: code.toUpperCase() });
    if (!coupon) {
      return res.status(404).json({
        success: false,
        message: 'Invalid coupon code'
      });
    }

    if (coupon.expiry && new Date() > new Date(coupon.expiry)) {
      return res.status(400).json({
        success: false,
        message: 'Coupon has expired'
      });
    }

    if (coupon.usedCount >= coupon.usageLimit) {
      return res.status(400).json({
        success: false,
        message: 'Coupon usage limit reached'
      });
    }

    if (coupon.minOrder && numericAmount < coupon.minOrder) {
      return res.status(400).json({
        success: false,
        message: `Minimum order amount of ₹${coupon.minOrder} required`
      });
    }

    if (coupon.applicableFor && coupon.applicableFor.length > 0) {
      if (!coupon.applicableFor.includes(requirementType)) {
        return res.status(400).json({
          success: false,
          message: `Coupon only applicable for: ${coupon.applicableFor.join(', ')}`
        });
      }
    }

    if (coupon.firstTimeOnly) {
      const existingLead = await Lead.findOne({ email: email.toLowerCase() });
      if (existingLead) {
        return res.status(400).json({
          success: false,
          message: 'This coupon is only for first-time users'
        });
      }
    }

    let discount = 0;
    if (coupon.type === 'percentage') {
      discount = (numericAmount * coupon.value) / 100;
    } else { 
      discount = coupon.value;
    }
    discount = Math.min(discount, numericAmount);
    const finalPrice = numericAmount - discount;


    return res.status(200).json({
      success: true,
      discount,
      finalPrice,
      message: 'Coupon is valid'
    });
  } catch (error) {
    console.error('Validate coupon error:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};