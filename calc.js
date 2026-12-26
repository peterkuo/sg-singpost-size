'use strict';

// SingPost Domestic Mail & Parcel Tiers (Singapore, effective 1 January 2026, incl. GST)
// Sources: SingPost Postage Rates & Speedpost Standard Domestic Guidelines (2025-2026)
const SINGPOST_MIN_BASIC_MAIL = Object.freeze({
  lengthMm: 140,
  widthMm: 90,
  thicknessMm: 0.2
});

const SINGPOST_REGISTERED_ADDON_CENTS = 616; // +S$6.16 optional Registered Service for Basic Mail

const SINGPOST_TIERS = Object.freeze([
  {
    id: 'standard-regular',
    category: 'mail',
    delivery: 'letterbox',
    tracked: false,
    maxDimsMm: [240, 162, 6],
    minDimsMm: [140, 90, 0.2],
    maxWeightG: 500,
    rateCents: 62
  },
  {
    id: 'standard-large',
    category: 'mail',
    delivery: 'letterbox',
    tracked: false,
    maxDimsMm: [324, 229, 14],
    minDimsMm: [140, 90, 0.2],
    maxWeightG: 500,
    rateCents: 90
  },
  {
    id: 'tracked-letterbox',
    category: 'package',
    delivery: 'letterbox',
    tracked: true,
    maxDimsMm: [324, 229, 65],
    minDimsMm: null,
    maxWeightG: 2000,
    rateCents: 200
  },
  {
    id: 'speedpost-standard',
    category: 'parcel',
    delivery: 'doorstep',
    tracked: true,
    maxDimsMm: [600, 400, 300],
    minDimsMm: null,
    maxWeightG: 30000,
    rateCents: 620
  },
  {
    id: 'speedpost-bulky',
    category: 'parcel',
    delivery: 'doorstep',
    tracked: true,
    maxDimsMm: null,
    maxLengthMm: 1500,
    maxLinearMm: 3000, // L + 2W + 2H <= 3000 mm (3 m)
    minDimsMm: null,
    maxWeightG: 30000,
    rateCents: 1230
  }
]);

const SINGPOST_PRESETS = Object.freeze({
  dl: Object.freeze({ lengthMm: 220, widthMm: 110, thicknessMm: 3, weightG: 40 }),
  c4: Object.freeze({ lengthMm: 320, widthMm: 225, thicknessMm: 8, weightG: 180 }),
  smallBox: Object.freeze({ lengthMm: 250, widthMm: 180, thicknessMm: 50, weightG: 450 }),
  mediumBox: Object.freeze({ lengthMm: 380, widthMm: 280, thicknessMm: 180, weightG: 2400 })
});

function clampNumber(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function round1(n) {
  return Math.round(n * 10) / 10;
}

function normalizeParcelInput(raw = {}) {
  const lengthMm = round1(clampNumber(raw.lengthMm, 1, 3000, 220));
  const widthMm = round1(clampNumber(raw.widthMm, 1, 3000, 110));
  const thicknessMm = round1(clampNumber(raw.thicknessMm, 0.1, 3000, 3));
  const weightG = Math.round(clampNumber(raw.weightG, 1, 100000, 40));
  const requireTracked = Boolean(raw.requireTracked);
  const unitMode = raw.unitMode === 'cmkg' ? 'cmkg' : 'mmg';
  return { lengthMm, widthMm, thicknessMm, weightG, requireTracked, unitMode };
}

function sortDimensions(lengthMm, widthMm, thicknessMm) {
  return [lengthMm, widthMm, thicknessMm].sort((a, b) => b - a);
}

function formatSGD(cents) {
  return 'S$' + (cents / 100).toFixed(2);
}

function evaluateTier(tier, sortedDims, weightG) {
  const [L, W, T] = sortedDims;
  const linearMm = round1(L + 2 * W + 2 * T);
  const reasons = [];

  const overWeightG = Math.max(0, weightG - tier.maxWeightG);
  if (overWeightG > 0) {
    reasons.push({ code: 'weight', excess: overWeightG, limit: tier.maxWeightG });
  }

  let belowMin = false;
  if (tier.minDimsMm) {
    const [minL, minW, minT] = tier.minDimsMm;
    if (L < minL || W < minW || T < minT) {
      belowMin = true;
      reasons.push({ code: 'belowMin', dims: [L, W, T], minDims: tier.minDimsMm });
    }
  }

  let overThicknessMm = 0;
  let overWidthMm = 0;
  let overLengthMm = 0;
  let overLinearMm = 0;

  if (tier.maxDimsMm) {
    const [maxL, maxW, maxT] = tier.maxDimsMm;
    if (T > maxT) {
      overThicknessMm = round1(T - maxT);
      reasons.push({ code: 'thickness', excess: overThicknessMm, limit: maxT });
    }
    if (W > maxW) {
      overWidthMm = round1(W - maxW);
      reasons.push({ code: 'width', excess: overWidthMm, limit: maxW });
    }
    if (L > maxL) {
      overLengthMm = round1(L - maxL);
      reasons.push({ code: 'length', excess: overLengthMm, limit: maxL });
    }
  } else {
    if (L > tier.maxLengthMm) {
      overLengthMm = round1(L - tier.maxLengthMm);
      reasons.push({ code: 'length', excess: overLengthMm, limit: tier.maxLengthMm });
    }
    if (linearMm > tier.maxLinearMm) {
      overLinearMm = round1(linearMm - tier.maxLinearMm);
      reasons.push({ code: 'girth', excess: overLinearMm, limit: tier.maxLinearMm });
    }
  }

  const fits = reasons.length === 0;
  const margins = tier.maxDimsMm
    ? {
        lengthMm: round1(tier.maxDimsMm[0] - L),
        widthMm: round1(tier.maxDimsMm[1] - W),
        thicknessMm: round1(tier.maxDimsMm[2] - T),
        weightG: tier.maxWeightG - weightG,
        linearMm: null
      }
    : {
        lengthMm: round1(tier.maxLengthMm - L),
        widthMm: null,
        thicknessMm: null,
        weightG: tier.maxWeightG - weightG,
        linearMm: round1(tier.maxLinearMm - linearMm)
      };

  return {
    tier,
    fits,
    belowMin,
    reasons,
    primaryReason: reasons[0] || null,
    margins,
    linearMm
  };
}

function calculateSingPost(rawInput = {}) {
  const input = normalizeParcelInput(rawInput);
  const sortedDims = sortDimensions(input.lengthMm, input.widthMm, input.thicknessMm);
  const [L, W, T] = sortedDims;
  const linearMm = round1(L + 2 * W + 2 * T);

  const belowMinBasicMail =
    L < SINGPOST_MIN_BASIC_MAIL.lengthMm ||
    W < SINGPOST_MIN_BASIC_MAIL.widthMm ||
    T < SINGPOST_MIN_BASIC_MAIL.thicknessMm;

  const evaluations = SINGPOST_TIERS.map(tier => evaluateTier(tier, sortedDims, input.weightG));
  const cheapestOverall = evaluations.find(e => e.fits) || null;
  const cheapestTracked = evaluations.find(e => e.fits && e.tier.tracked) || null;
  const recommended = input.requireTracked ? cheapestTracked : cheapestOverall;

  return {
    input,
    sortedDims,
    linearMm,
    belowMinBasicMail,
    evaluations,
    cheapestOverall,
    cheapestTracked,
    recommended,
    registeredFallbackCents: cheapestOverall && !cheapestOverall.tier.tracked
      ? cheapestOverall.tier.rateCents + SINGPOST_REGISTERED_ADDON_CENTS
      : null
  };
}

if (typeof module !== 'undefined') {
  module.exports = {
    SINGPOST_MIN_BASIC_MAIL,
    SINGPOST_REGISTERED_ADDON_CENTS,
    SINGPOST_TIERS,
    SINGPOST_PRESETS,
    normalizeParcelInput,
    sortDimensions,
    formatSGD,
    evaluateTier,
    calculateSingPost
  };
}
