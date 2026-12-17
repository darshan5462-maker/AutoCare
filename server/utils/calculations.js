const round2 = (num) => Math.round((Number(num || 0) + Number.EPSILON) * 100) / 100;

/**
 * Computes all invoice monetary totals deterministically on the server.
 */
function calculateInvoiceTotals({
  tasks = [],
  partsUsed = [],
  additionalCharges = 0,
  discount = 0,
  gstRate = 18,
  amountPaid = 0,
}) {
  const labourTotal = round2(
    tasks.reduce((sum, task) => sum + Math.max(0, Number(task.labourCost || 0)), 0)
  );
  const partsTotal = round2(
    partsUsed.reduce(
      (sum, part) => sum + round2(Math.max(0, Number(part.quantity || 0)) * Math.max(0, Number(part.unitPrice || 0))),
      0
    )
  );
  const safeAdditional = round2(Math.max(0, Number(additionalCharges || 0)));
  const subtotal = round2(labourTotal + partsTotal + safeAdditional);
  const safeDiscount = round2(Math.min(Math.max(0, Number(discount || 0)), subtotal));
  const taxableAmount = round2(Math.max(0, subtotal - safeDiscount));
  const safeGstRate = Math.max(0, Number(gstRate ?? 18));
  const gstAmount = round2((taxableAmount * safeGstRate) / 100);
  const grandTotal = round2(taxableAmount + gstAmount);
  const safePaid = round2(Math.max(0, Number(amountPaid || 0)));
  const balanceAmount = round2(Math.max(0, grandTotal - safePaid));

  let paymentStatus = 'Unpaid';
  if (grandTotal > 0 && safePaid >= grandTotal) {
    paymentStatus = 'Paid';
  } else if (safePaid > 0 && safePaid < grandTotal) {
    paymentStatus = 'Partial';
  } else if (grandTotal === 0 && safePaid === 0) {
    paymentStatus = 'Unpaid';
  }

  return {
    labourTotal,
    partsTotal,
    additionalCharges: safeAdditional,
    discount: safeDiscount,
    subtotal,
    taxableAmount,
    gstRate: safeGstRate,
    gstAmount,
    grandTotal,
    amountPaid: safePaid,
    balanceAmount,
    paymentStatus,
  };
}

module.exports = {
  round2,
  calculateInvoiceTotals,
};
