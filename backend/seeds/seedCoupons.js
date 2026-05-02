import Coupon from '../models/Coupon.js';

const defaultCoupons = [
  {
    code: 'SAVE10',
    type: 'percentage',
    value: 10,
    minOrder: 500,
    applicableFor: [],
    expiry: null,
    usageLimit: 100,
    firstTimeOnly: false,
  },
  {
    code: 'FLAT100',
    type: 'fixed',
    value: 100,
    minOrder: 0,
    applicableFor: ['Service'],
    expiry: null,
    usageLimit: 100,
    firstTimeOnly: false,
  },
  {
    code: 'NEWUSER',
    type: 'percentage',
    value: 20,
    minOrder: 0,
    applicableFor: [],
    expiry: null,
    usageLimit: 100,
    firstTimeOnly: true,
  },
  {
    code: 'EXPIRE50',
    type: 'fixed',
    value: 50,
    minOrder: 0,
    applicableFor: [],
    expiry: new Date(Date.now() - 24 * 60 * 60 * 1000), 
    usageLimit: 100,
    firstTimeOnly: false,
  },
];

export const seedCoupons = async () => {
  try {
    const count = await Coupon.countDocuments();
    if (count === 0) {
      await Coupon.insertMany(defaultCoupons);
      console.log('✅ Default coupons seeded');
    }
  } catch (error) {
    console.error('Seeding error:', error);
  }
};