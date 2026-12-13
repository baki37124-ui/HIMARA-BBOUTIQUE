import { jsPDF } from 'jspdf';
import type {
  LegalPageContent,
  OrderReceipt,
  PartnerAcknowledgmentRecord,
  SystemConfig,
} from '../types/himara';
import {
  CHARTER_LEGAL_PAGES,
  HIMARA_GROUP_ENTITY_NOTICE,
  HIMARA_OFFICIAL_EMBLEM_PATH,
  LEGAL_CHARTER_VERSION,
  OFFICIAL_LEGAL_CHECKBOX_LABEL,
} from '../data/himaraLegalCharter';
import { formatStorePrice } from './formatPrice';
import { getLiveBoutiqueUrl } from './himaraHelpers';

let cachedLogoDataUrl: string | null | undefined;

async function loadEmblemAsDataUrl(): Promise<string | null> {
  if (cachedLogoDataUrl !== undefined) return cachedLogoDataUrl;
  try {
    const dataUrl = await new Promise<string | null>((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth || 256;
          canvas.height = img.naturalHeight || 256;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(null);
            return;
          }
          ctx.drawImage(img, 0, 0);
          resolve(canvas.toDataURL('image/jpeg', 0.92));
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = HIMARA_OFFICIAL_EMBLEM_PATH;
    });
    cachedLogoDataUrl = dataUrl;
    return dataUrl;
  } catch {
    cachedLogoDataUrl = null;
    return null;
  }
}

function sanitizeFileName(raw: string): string {
  return (
    raw
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'Document-Himara'
  );
}

function savePdfSafely(doc: jsPDF, fileName: string): void {
  try {
    doc.save(fileName);
  } catch {
    try {
      const blobUrl = doc.output('bloburl');
      const link = document.createElement('a');
      link.href = typeof blobUrl === 'string' ? blobUrl : String(blobUrl);
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.click();
    } catch {
      // Ignorer silencieusement si le navigateur intégré bloque les téléchargements locaux
    }
  }
}

function drawHeaderBanner(
  doc: jsPDF,
  logoDataUrl: string | null,
  kicker: string,
  title: string,
  subtitle: string
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  doc.setFillColor(17, 59, 43); // #113B2B
  doc.rect(0, 0, pageWidth, 34, 'F');

  doc.setDrawColor(212, 165, 55); // #D4A537
  doc.setLineWidth(0.9);
  doc.line(0, 34, pageWidth, 34);

  if (logoDataUrl) {
    try {
      doc.addImage(logoDataUrl, 'JPEG', 12, 5, 24, 24);
    } catch {
      // Ignore if image embed fails
    }
  }

  const textStartX = logoDataUrl ? 41 : 14;
  doc.setTextColor(212, 165, 55);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(kicker, textStartX, 11.5);

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  const titleLines = doc.splitTextToSize(title, pageWidth - textStartX - 14);
  doc.text(titleLines[0] || title, textStartX, 19);

  doc.setTextColor(220, 227, 220);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  const subLines = doc.splitTextToSize(subtitle, pageWidth - textStartX - 14);
  doc.text(subLines.slice(0, 2), textStartX, 25.5);

  return 44;
}

function addAllFooters(doc: jsPDF) {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const portalUrl = getLiveBoutiqueUrl('');

  for (let i = 1; i <= totalPages; i += 1) {
    doc.setPage(i);
    doc.setDrawColor(212, 165, 55);
    doc.setLineWidth(0.3);
    doc.line(14, pageHeight - 15, pageWidth - 14, pageHeight - 15);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(79, 91, 83);
    doc.text(
      `Himara Boutique · Entité de Himara Group | ${portalUrl || 'Portail officiel'} | himaragroup01@gmail.com`,
      14,
      pageHeight - 9.5
    );
    doc.setFont('helvetica', 'bold');
    doc.text(`Page ${i} / ${totalPages}`, pageWidth - 14, pageHeight - 9.5, { align: 'right' });
  }
}

function ensureSpace(doc: jsPDF, currentY: number, neededHeight: number): number {
  const pageHeight = doc.internal.pageSize.getHeight();
  if (currentY + neededHeight <= pageHeight - 22) return currentY;
  doc.addPage();
  return 20;
}

function drawSignatureBox(doc: jsPDF, startY: number, dateLabel: string): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = ensureSpace(doc, startY, 32);

  doc.setFillColor(250, 249, 244);
  doc.setDrawColor(17, 59, 43);
  doc.setLineWidth(0.5);
  doc.roundedRect(14, y, pageWidth - 28, 25, 2, 2, 'FD');

  // Checkbox mark
  doc.setFillColor(17, 59, 43);
  doc.rect(19, y + 6, 4.5, 4.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('X', 20.1, y + 9.4);

  doc.setTextColor(17, 59, 43);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(OFFICIAL_LEGAL_CHECKBOX_LABEL, 27, y + 9.5);

  doc.setTextColor(79, 91, 83);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  const note = doc.splitTextToSize(
    `Signature électronique validée le ${dateLabel}. Conformément aux lois nationales (RDC / OHADA) et internationales (CNUDCI) sur le commerce électronique, cette case cochée tient lieu de signature manuscrite irrévocable.`,
    pageWidth - 40
  );
  doc.text(note, 27, y + 15);

  return y + 31;
}

export async function downloadLegalPagePdf(page: LegalPageContent): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const logoDataUrl = await loadEmblemAsDataUrl();
  const pageWidth = doc.internal.pageSize.getWidth();

  let y = drawHeaderBanner(
    doc,
    logoDataUrl,
    `HIMARA GROUP · HIMARA BOUTIQUE · ${page.version}`,
    page.title,
    "Document officiel — Branches : Himara App · Himara Kiosque · Himara Emplois · Himara Événement"
  );

  // Entity notice box
  doc.setFillColor(244, 243, 235);
  doc.setDrawColor(212, 165, 55);
  doc.roundedRect(14, y, pageWidth - 28, 17, 2, 2, 'FD');
  doc.setTextColor(23, 35, 29);
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.5);
  const entityLines = doc.splitTextToSize(HIMARA_GROUP_ENTITY_NOTICE, pageWidth - 36);
  doc.text(entityLines, 18, y + 6);
  y += 23;

  for (const sec of page.sections) {
    const headingLines = doc.splitTextToSize(sec.heading, pageWidth - 28);
    const bodyLines = doc.splitTextToSize(sec.body, pageWidth - 28);
    const blockHeight = headingLines.length * 5.2 + bodyLines.length * 4.5 + 8;

    y = ensureSpace(doc, y, Math.min(blockHeight, 48));

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(17, 59, 43);
    doc.text(headingLines, 14, y);
    y += headingLines.length * 5.2 + 1.5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(35, 45, 40);
    for (const line of bodyLines) {
      y = ensureSpace(doc, y, 6);
      doc.text(line, 14, y);
      y += 4.6;
    }
    y += 5;
  }

  drawSignatureBox(doc, y + 2, page.updatedAt || new Date().toLocaleDateString('fr-FR'));
  addAllFooters(doc);
  savePdfSafely(doc, `${sanitizeFileName(`Himara-${page.title}`)}.pdf`);
}

export async function downloadCompleteLegalPackPdf(
  pages: LegalPageContent[] = CHARTER_LEGAL_PAGES
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const logoDataUrl = await loadEmblemAsDataUrl();
  const pageWidth = doc.internal.pageSize.getWidth();

  const prioritySlugs = [
    'reglement-interieur',
    'contrat-achat-vente',
    'contrat-partenariat-app',
    'contrat-partenariat-kiosque',
    'contrat-partenariat-emplois',
    'contrat-partenariat-evenement',
  ];
  const ordered = [
    ...prioritySlugs
      .map((s) => pages.find((p) => p.slug === s) ?? CHARTER_LEGAL_PAGES.find((p) => p.slug === s))
      .filter((p): p is LegalPageContent => Boolean(p)),
  ];

  let y = drawHeaderBanner(
    doc,
    logoDataUrl,
    `HIMARA GROUP · DOSSIER JURIDIQUE OFFICIEL · ${LEGAL_CHARTER_VERSION}`,
    'Règlement Intérieur Général & Contrats des 4 Branches',
    'Himara Boutique (Himara App · Himara Kiosque · Himara Emplois · Himara Événement)'
  );

  doc.setFillColor(244, 243, 235);
  doc.setDrawColor(212, 165, 55);
  doc.roundedRect(14, y, pageWidth - 28, 18, 2, 2, 'FD');
  doc.setTextColor(23, 35, 29);
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.5);
  doc.text(doc.splitTextToSize(HIMARA_GROUP_ENTITY_NOTICE, pageWidth - 36), 18, y + 6);
  y += 25;

  ordered.forEach((docPage, idx) => {
    if (idx > 0) {
      doc.addPage();
      y = 20;
    }

    doc.setFillColor(17, 59, 43);
    doc.rect(14, y - 5, pageWidth - 28, 10, 'F');
    doc.setTextColor(212, 165, 55);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(`${idx + 1}. ${docPage.title}`, 18, y + 1.5);
    y += 12;

    for (const sec of docPage.sections) {
      const headingLines = doc.splitTextToSize(sec.heading, pageWidth - 28);
      y = ensureSpace(doc, y, 16);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(17, 59, 43);
      doc.text(headingLines, 14, y);
      y += headingLines.length * 4.8 + 1.2;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.2);
      doc.setTextColor(35, 45, 40);
      const bodyLines = doc.splitTextToSize(sec.body, pageWidth - 28);
      for (const line of bodyLines) {
        y = ensureSpace(doc, y, 5.5);
        doc.text(line, 14, y);
        y += 4.4;
      }
      y += 4;
    }
  });

  drawSignatureBox(doc, y + 3, new Date().toLocaleDateString('fr-FR'));
  addAllFooters(doc);
  savePdfSafely(doc, 'Himara-Boutique-Reglement-et-Contrats-Complets.pdf');
}

export async function downloadClientReceiptPdf(
  receipt: OrderReceipt,
  currency: SystemConfig['defaultCurrency'] = 'USD ($)'
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const logoDataUrl = await loadEmblemAsDataUrl();
  const pageWidth = doc.internal.pageSize.getWidth();

  let y = drawHeaderBanner(
    doc,
    logoDataUrl,
    'HIMARA GROUP · HIMARA BOUTIQUE · REÇU OFFICIEL CLIENT',
    `Reçu officiel de commande · ${receipt.id}`,
    `Émis le ${receipt.date} · Statut serveur : ${receipt.status || 'Confirmée'}`
  );

  // Buyer & Payment Metadata Card
  doc.setFillColor(250, 249, 244);
  doc.setDrawColor(212, 165, 55);
  doc.roundedRect(14, y, pageWidth - 28, 42, 2, 2, 'FD');

  doc.setTextColor(17, 59, 43);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('INFORMATIONS DE TRANSACTION', 18, y + 7);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(23, 35, 29);
  const leftMeta = [
    `Client / Acheteur : ${receipt.buyerName}`,
    `Contact : ${receipt.buyerContact || receipt.buyerEmail || 'Non précisé'}`,
    `Date : ${receipt.date}`,
    `Statut : ${receipt.status || 'Confirmée'}`,
  ];
  const rightMeta = [
    `Moyen de paiement : ${receipt.paymentMethod}`,
    `Bénéficiaire : ${receipt.beneficiary}`,
    `Réf. transaction : ${receipt.transactionRef || 'Validation automatique serveur'}`,
    `Passerelle : ${receipt.gatewayProvider || 'Serveur Himara Boutique'}`,
  ];
  leftMeta.forEach((txt, i) => {
    doc.text(doc.splitTextToSize(txt, 82)[0] || txt, 18, y + 14 + i * 6);
  });
  rightMeta.forEach((txt, i) => {
    doc.text(doc.splitTextToSize(txt, 88)[0] || txt, 104, y + 14 + i * 6);
  });
  y += 50;

  // Items Table Header
  doc.setFillColor(17, 59, 43);
  doc.rect(14, y, pageWidth - 28, 9, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('ARTICLE / SERVICE', 18, y + 6);
  doc.text('BRANCHE', 112, y + 6);
  doc.text('QTÉ', 148, y + 6);
  doc.text('MONTANT', pageWidth - 18, y + 6, { align: 'right' });
  y += 12;

  for (const item of receipt.items) {
    y = ensureSpace(doc, y, 10);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(23, 35, 29);
    const titleShort = doc.splitTextToSize(item.title, 88)[0] || item.title;
    doc.text(titleShort, 18, y);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(79, 91, 83);
    doc.text(String(item.branch).toUpperCase(), 112, y);
    doc.text(String(item.quantity), 150, y);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(17, 59, 43);
    const subTotalLabel =
      item.priceUsd === 0
        ? 'Gratuit'
        : formatStorePrice(item.priceUsd * item.quantity, currency);
    doc.text(subTotalLabel, pageWidth - 18, y, { align: 'right' });

    doc.setDrawColor(225, 223, 212);
    doc.line(14, y + 3, pageWidth - 14, y + 3);
    y += 9;
  }

  y = ensureSpace(doc, y, 20);
  doc.setFillColor(244, 243, 235);
  doc.setDrawColor(17, 59, 43);
  doc.roundedRect(14, y, pageWidth - 28, 12, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(17, 59, 43);
  doc.text('TOTAL PAYÉ / FACTURÉ', 18, y + 7.8);
  doc.text(
    receipt.totalUsd === 0 ? '0,00 $ (Gratuit)' : formatStorePrice(receipt.totalUsd, currency),
    pageWidth - 18,
    y + 7.8,
    { align: 'right' }
  );
  y += 18;

  const signedAt = receipt.legalAcceptedAt
    ? new Date(receipt.legalAcceptedAt).toLocaleString('fr-FR')
    : receipt.date;
  drawSignatureBox(doc, y, signedAt);

  addAllFooters(doc);
  savePdfSafely(doc, `Recu-Officiel-Himara-${sanitizeFileName(receipt.id)}.pdf`);
}

export async function downloadPartnerAcknowledgmentPdf(
  ack: PartnerAcknowledgmentRecord
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const logoDataUrl = await loadEmblemAsDataUrl();
  const pageWidth = doc.internal.pageSize.getWidth();

  let y = drawHeaderBanner(
    doc,
    logoDataUrl,
    'HIMARA GROUP · HIMARA BOUTIQUE · ACCUSÉ DE RÉCEPTION OFFICIEL',
    `Accusé de réception Partenaire · ${ack.referenceCode}`,
    `Branche : ${ack.branchName} · Enregistré le ${ack.dateTime}`
  );

  doc.setFillColor(244, 243, 235);
  doc.setDrawColor(212, 165, 55);
  doc.roundedRect(14, y, pageWidth - 28, 17, 2, 2, 'FD');
  doc.setTextColor(23, 35, 29);
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.5);
  doc.text(doc.splitTextToSize(HIMARA_GROUP_ENTITY_NOTICE, pageWidth - 36), 18, y + 6);
  y += 23;

  // Partner & Operation Summary Box
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(17, 59, 43);
  doc.roundedRect(14, y, pageWidth - 28, 66, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(17, 59, 43);
  doc.text('DÉTAILS DE L’ENREGISTREMENT PARTENAIRE', 18, y + 8);

  const rows: [string, string][] = [
    ['Référence dossier', ack.referenceCode],
    ['Date & heure', ack.dateTime],
    ['Partenaire / Titulaire', ack.partnerName],
    ['Branche concernée', ack.branchName],
    ['Nature de l’opération', ack.operationType],
    ['Titre / Objet enregistré', ack.itemTitle],
    ['Identifiant / ISBN / Code', ack.identifierOrIsbn || 'Attribué par Himara Boutique'],
    ['Formule / Régime', ack.commissionFormula || 'Conforme au contrat de branche'],
    ['Statut actuel', ack.status],
  ];

  doc.setFontSize(9);
  rows.forEach(([label, value], idx) => {
    const rowY = y + 15 + idx * 5.5;
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(79, 91, 83);
    doc.text(`${label} :`, 18, rowY);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(23, 35, 29);
    const valLine = doc.splitTextToSize(value, pageWidth - 88)[0] || value;
    doc.text(valLine, 70, rowY);
  });
  y += 74;

  if (ack.summaryNote) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(17, 59, 43);
    doc.text('ENGAGEMENTS & SUIVI ADMINISTRATIF', 14, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(35, 45, 40);
    const noteLines = doc.splitTextToSize(ack.summaryNote, pageWidth - 28);
    doc.text(noteLines, 14, y);
    y += noteLines.length * 4.6 + 6;
  }

  drawSignatureBox(doc, y, ack.dateTime);
  addAllFooters(doc);
  savePdfSafely(doc, `Accuse-Reception-Himara-${sanitizeFileName(ack.referenceCode)}.pdf`);
}
