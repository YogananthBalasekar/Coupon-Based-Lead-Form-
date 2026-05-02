import Lead from '../models/Lead.js';
import Coupon from '../models/Coupon.js';

export const submitLead = async (req, res) => {
  try {
    const {
      name, phone, email, city, requirementType,
      amount, budget, message, couponCode
    } = req.body;

    const required = ['name', 'phone', 'email', 'city', 'requirementType', 'amount'];
    const missing = required.filter(f => !req.body[f]);
    if (missing.length) {
      return res.status(400).json({
        success: false,
        message: `Missing fields: ${missing.join(', ')}`
      });
    }

    const numericAmount = Number(amount);
    if (isNaN(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Amount must be a positive number'
      });
    }

    const duplicate = await Lead.findOne({
      $or: [{ email: email.toLowerCase() }, { phone }],
      createdAt: { $gte: new Date(Date.now() - 5 * 60 * 1000) }
    });
    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: 'Duplicate submission. Please wait 5 minutes before trying again.'
      });
    }

    let discount = 0;
    let finalPrice = numericAmount;
    let appliedCouponCode = null;

    if (couponCode) {
      const coupon = await Coupon.findOne({ code: couponCode.toUpperCase() });
      if (!coupon) {
        return res.status(400).json({
          success: false,
          message: 'Invalid coupon code'
        });
      }

      if (coupon.expiry && new Date() > new Date(coupon.expiry)) {
        return res.status(400).json({ success: false, message: 'Coupon expired' });
      }
      if (coupon.usedCount >= coupon.usageLimit) {
        return res.status(400).json({ success: false, message: 'Coupon usage limit reached' });
      }
      if (coupon.minOrder && numericAmount < coupon.minOrder) {
        return res.status(400).json({ success: false, message: `Minimum order ₹${coupon.minOrder}` });
      }
      if (coupon.applicableFor?.length && !coupon.applicableFor.includes(requirementType)) {
        return res.status(400).json({ success: false, message: `Not applicable for ${requirementType}` });
      }
      if (coupon.firstTimeOnly) {
        const existing = await Lead.findOne({ email: email.toLowerCase() });
        if (existing) {
          return res.status(400).json({ success: false, message: 'First-time users only' });
        }
      }

      if (coupon.type === 'percentage') {
        discount = (numericAmount * coupon.value) / 100;
      } else {
        discount = coupon.value;
      }
      discount = Math.min(discount, numericAmount);
      finalPrice = numericAmount - discount;

      const updatedCoupon = await Coupon.findOneAndUpdate(
        { _id: coupon._id, usedCount: { $lt: coupon.usageLimit } },
        { $inc: { usedCount: 1 } },
        { new: true }
      );
      if (!updatedCoupon) {
        return res.status(400).json({
          success: false,
          message: 'Coupon usage limit reached just now. Please try again.'
        });
      }
      appliedCouponCode = coupon.code;
    }

    const leadData = {
      name,
      phone,
      email: email.toLowerCase(),
      city,
      requirementType,
      amount: numericAmount,
      budget: budget || numericAmount,
      message: message || '',
      couponCode: appliedCouponCode,
      discount,
      finalPrice,
    };
    const lead = await Lead.create(leadData);

    return res.status(201).json({
      success: true,
      message: 'Form submitted successfully',
      lead: {
        id: lead._id,
        name: lead.name,
        email: lead.email,
        couponCode: lead.couponCode,
        discount: lead.discount,
        finalPrice: lead.finalPrice,
        createdAt: lead.createdAt
      }
    });
  } catch (error) {
    console.error('Submit lead error:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

export const getLeads = async (req, res) => {
  try {
    const leads = await Lead.find().sort({ createdAt: -1 });
    return res.status(200).json({
      success: true,
      count: leads.length,
      leads
    });
  } catch (error) {
    console.error('Get leads error:', error);
    return res.status(500).json({
      success: false,
      message: 'Error fetching leads'
    });
  }
};
export const importLeads = async (req, res) => {
  try {
    const { leads } = req.body;
    if (!leads || !Array.isArray(leads) || leads.length === 0) {
      return res.status(400).json({ success: false, message: 'No leads to import' });
    }

    let importedCount = 0;
    for (const lead of leads) {
      if (!lead.name || !lead.phone || !lead.email || !lead.city || !lead.requirementType) {
        continue; 
      }
      const existing = await Lead.findOne({
        $or: [{ email: lead.email }, { phone: lead.phone }],
      });
      if (existing) continue; 
      await Lead.create({
        name: lead.name,
        phone: lead.phone,
        email: lead.email,
        city: lead.city,
        requirementType: lead.requirementType,
        amount: lead.amount || lead.budget || 0,
        budget: lead.budget || lead.amount || 0,
        message: lead.message || '',
        couponCode: lead.couponCode || '',
        discount: lead.discount || 0,
        finalPrice: lead.finalPrice || (lead.amount || 0),
      });
      importedCount++;
    }

    res.json({ success: true, importedCount, message: `Imported ${importedCount} leads` });
  } catch (error) {
    console.error('Import error:', error);
    res.status(500).json({ success: false, message: 'Import failed' });
  }
};