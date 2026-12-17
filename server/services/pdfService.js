const PDFDocument = require('pdfkit');
const dayjs = require('dayjs');

function formatINR(value) {
  return `Rs. ${Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Streams a formatted A4 Tax Invoice PDF directly to the HTTP response.
 */
function streamInvoicePDF(serviceRecord, res) {
  const doc = new PDFDocument({ margin: 45, size: 'A4' });
  const inv = serviceRecord.invoice || {};
  const customer = serviceRecord.customerId || {};
  const vehicle = serviceRecord.vehicleId || {};

  const filename = `${inv.invoiceNumber || serviceRecord.jobCardNumber || 'invoice'}.pdf`;
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

  doc.pipe(res);

  // Header Banner
  doc.rect(0, 0, doc.page.width, 95).fill('#101828');
  doc.fillColor('#FFFFFF').fontSize(22).font('Helvetica-Bold').text('AUTOCARE SERVICE CENTRE', 45, 28);
  doc.fontSize(10).font('Helvetica').fillColor('#CBD5E1').text('Smart Vehicle Care. Simplified Maintenance.', 45, 55);
  doc.text('Plot 42, MIDC Automotive Hub, Pune - 411018 | GSTIN: 27AABCA9012K1Z5', 45, 70);

  doc.fillColor('#FFFFFF').fontSize(16).font('Helvetica-Bold').text('TAX INVOICE', 400, 30, { align: 'right', width: 150 });
  doc.fontSize(10).font('Helvetica').text(inv.invoiceNumber || 'DRAFT', 400, 52, { align: 'right', width: 150 });
  doc.text(`Date: ${dayjs(inv.invoiceDate || new Date()).format('DD MMM YYYY')}`, 400, 67, { align: 'right', width: 150 });

  doc.fillColor('#0F172A');
  let y = 115;

  // Customer & Vehicle details boxes
  doc.fontSize(10).font('Helvetica-Bold').text('BILLED TO', 45, y);
  doc.text('VEHICLE & JOB DETAILS', 310, y);
  y += 16;

  doc.font('Helvetica').fontSize(9.5).fillColor('#334155');
  doc.text(customer.name || 'Customer', 45, y);
  doc.text(`Phone: ${customer.phone || '-'}`, 45, y + 14);
  doc.text(`Email: ${customer.email || '-'}`, 45, y + 28);
  doc.text(
    [customer.address, customer.city, customer.state, customer.pinCode].filter(Boolean).join(', ') || '-',
    45,
    y + 42,
    { width: 240 }
  );

  doc.text(`Job Card: ${serviceRecord.jobCardNumber}`, 310, y);
  doc.text(`Reg No: ${vehicle.registrationNumber || '-'} (${vehicle.make || ''} ${vehicle.model || ''})`, 310, y + 14);
  doc.text(`Odometer: ${Number(serviceRecord.odometerAtService || 0).toLocaleString('en-IN')} km`, 310, y + 28);
  doc.text(`Mechanic: ${serviceRecord.mechanicName || '-'} | Status: ${inv.paymentStatus || 'Unpaid'}`, 310, y + 42);

  y += 78;

  // Helper to draw table header
  const drawTableHeader = (title, colLabels, colWidths, startY) => {
    doc.fontSize(11).font('Helvetica-Bold').fillColor('#101828').text(title, 45, startY);
    const barY = startY + 18;
    doc.rect(45, barY, 505, 22).fill('#F1F5F9');
    doc.fillColor('#0F172A').fontSize(9).font('Helvetica-Bold');
    let x = 52;
    colLabels.forEach((label, idx) => {
      const align = idx >= colLabels.length - 1 ? 'right' : 'left';
      doc.text(label, x, barY + 6, { width: colWidths[idx] - 8, align });
      x += colWidths[idx];
    });
    return barY + 28;
  };

  // Tasks Table
  const taskCols = [220, 115, 75, 95];
  y = drawTableHeader('SERVICE TASKS & LABOUR', ['Task Description', 'Technician', 'Status', 'Labour (INR)'], taskCols, y);

  doc.font('Helvetica').fontSize(9).fillColor('#334155');
  if (!serviceRecord.tasks || serviceRecord.tasks.length === 0) {
    doc.text('No labour tasks recorded.', 52, y);
    y += 20;
  } else {
    for (const task of serviceRecord.tasks) {
      if (y > 700) {
        doc.addPage();
        y = 50;
      }
      doc.text(task.taskName, 52, y, { width: 212 });
      doc.text(task.technicianName || '-', 272, y, { width: 107 });
      doc.text(task.taskStatus || 'Done', 387, y, { width: 67 });
      doc.text(formatINR(task.labourCost), 462, y, { width: 80, align: 'right' });
      y += 20;
      doc.moveTo(45, y - 4).lineTo(550, y - 4).strokeColor('#E2E8F0').lineWidth(0.5).stroke();
    }
  }

  y += 14;
  if (y > 660) {
    doc.addPage();
    y = 50;
  }

  // Parts Table
  const partCols = [205, 85, 55, 75, 85];
  y = drawTableHeader('SPARE PARTS USED', ['Part Name', 'Code', 'Qty', 'Unit Price', 'Total (INR)'], partCols, y);

  doc.font('Helvetica').fontSize(9).fillColor('#334155');
  if (!serviceRecord.partsUsed || serviceRecord.partsUsed.length === 0) {
    doc.text('No spare parts consumed.', 52, y);
    y += 20;
  } else {
    for (const part of serviceRecord.partsUsed) {
      if (y > 700) {
        doc.addPage();
        y = 50;
      }
      doc.text(part.partName, 52, y, { width: 195 });
      doc.text(part.partCode, 257, y, { width: 78 });
      doc.text(String(part.quantity), 342, y, { width: 48 });
      doc.text(formatINR(part.unitPrice), 397, y, { width: 68 });
      doc.text(formatINR(part.totalPrice), 472, y, { width: 70, align: 'right' });
      y += 20;
      doc.moveTo(45, y - 4).lineTo(550, y - 4).strokeColor('#E2E8F0').lineWidth(0.5).stroke();
    }
  }

  // Totals Summary Box
  y += 18;
  if (y > 620) {
    doc.addPage();
    y = 50;
  }

  const summaryRows = [
    ['Labour Total', formatINR(inv.labourTotal)],
    ['Parts Total', formatINR(inv.partsTotal)],
    ['Additional Charges', formatINR(inv.additionalCharges)],
    ['Discount', `- ${formatINR(inv.discount)}`],
    ['Taxable Amount', formatINR(inv.taxableAmount)],
    [`GST (${inv.gstRate ?? 18}%)`, formatINR(inv.gstAmount)],
  ];

  doc.rect(310, y, 240, 152).fill('#F8FAFC').strokeColor('#CBD5E1').stroke();
  let sy = y + 10;
  doc.fontSize(9.5).font('Helvetica').fillColor('#334155');
  for (const [label, val] of summaryRows) {
    doc.text(label, 322, sy, { width: 120 });
    doc.text(val, 442, sy, { width: 98, align: 'right' });
    sy += 17;
  }

  doc.moveTo(320, sy + 2).lineTo(540, sy + 2).strokeColor('#94A3B8').stroke();
  sy += 8;
  doc.font('Helvetica-Bold').fontSize(11).fillColor('#101828');
  doc.text('Grand Total', 322, sy, { width: 120 });
  doc.text(formatINR(inv.grandTotal), 442, sy, { width: 98, align: 'right' });
  sy += 18;
  doc.fontSize(9.5).fillColor('#059669');
  doc.text('Amount Paid', 322, sy, { width: 120 });
  doc.text(formatINR(inv.amountPaid), 442, sy, { width: 98, align: 'right' });
  sy += 16;
  doc.fillColor(inv.balanceAmount > 0 ? '#E11D48' : '#0F172A');
  doc.text('Balance Due', 322, sy, { width: 120 });
  doc.text(formatINR(inv.balanceAmount), 442, sy, { width: 98, align: 'right' });

  doc.font('Helvetica').fontSize(8.5).fillColor('#64748B');
  doc.text(
    'Thank you for choosing AutoCare. This is a computer-generated invoice and does not require a physical signature.',
    45,
    760,
    { align: 'center', width: 505 }
  );

  doc.end();
}

module.exports = { streamInvoicePDF };
