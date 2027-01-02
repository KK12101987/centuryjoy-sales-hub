/**
 * LOB Product Category Mapping Utility
 * Maps product names to Premium/Non-Premium categories
 */

// Premium LOB products
const PREMIUM_PRODUCTS = [
  'CLUB PRIME BWP',
  'CLUB PRIME BWP 8X4',
  'CLUB PRIME BWP 19MM',
  'CENTURYTEAK',
  'CENTURYPLY',
];

// Non-Premium product mapping (inputs → outputs)
const NON_PREMIUM_MAPPINGS = {
  // Door products mapped to CLUB PRIME DOOR
  'CLUB PRIME DOOR BWP': 'CLUB PRIME DOOR',
  'CP DOOR BWP': 'CLUB PRIME DOOR',
  'CP DOOR BWP 1905MMX685.8MM': 'CLUB PRIME DOOR',
  'CP DOOR BWP GR 1905MMX685.8MM': 'CLUB PRIME DOOR',
  '30 MM CP DOOR BWP GR 2286 MMX1066.8 MM': 'CLUB PRIME DOOR',
  '32 MM CP DOOR BWP GR 2286 MMX1066.8 MM': 'CLUB PRIME DOOR',
  '30MM CP DOOR BWP GR 1981.2MMX685.8MM': 'CLUB PRIME DOOR',
};

/**
 * Maps a product name to its category
 * @param {string} productName - The product name from CSV
 * @returns {object} - { primaryCategory: 'Premium'|'Non-Premium', displayName: string, isMapped: boolean }
 */
export function mapLobToCategory(productName) {
  if (!productName) return { primaryCategory: 'Unknown', displayName: productName || 'N/A', isMapped: false };
  
  const cleanName = productName.trim().toUpperCase();
  
  // Check Premium products
  for (const premium of PREMIUM_PRODUCTS) {
    if (cleanName.includes(premium)) {
      return {
        primaryCategory: 'Premium',
        displayName: premium,
        isMapped: false,
      };
    }
  }
  
  // Check Non-Premium mappings
  for (const [input, output] of Object.entries(NON_PREMIUM_MAPPINGS)) {
    if (cleanName.includes(input)) {
      return {
        primaryCategory: 'Non-Premium',
        displayName: output,
        isMapped: true,
      };
    }
  }
  
  // Default to product category based on keywords
  if (cleanName.includes('DOOR') || cleanName.includes('CP ')) {
    return {
      primaryCategory: 'Non-Premium',
      displayName: productName,
      isMapped: false,
    };
  }
  
  if (cleanName.includes('PLYWOOD') || cleanName.includes('PLANK') || cleanName.includes('BWP')) {
    return {
      primaryCategory: 'Non-Premium',
      displayName: productName,
      isMapped: false,
    };
  }
  
  // Return as-is for unknown products
  return {
    primaryCategory: 'Other',
    displayName: productName,
    isMapped: false,
  };
}

/**
 * Processes an array of sales records and adds category information
 * @param {Array} records - Array of sales record objects
 * @returns {Array} - Records with added category fields
 */
export function enrichRecordsWithCategory(records) {
  return records.map(record => ({
    ...record,
    lobCategory: mapLobToCategory(record.ProductName),
    productCategory: mapLobToCategory(record.LOB)?.primaryCategory,
  }));
}

/**
 * Groups records by branch
 * @param {Array} records - Array of sales records
 * @returns {Map} - Map of branch name to records array
 */
export function groupByBranch(records) {
  const groups = new Map();
  records.forEach(record => {
    const branch = record.Branch || 'Unknown';
    if (!groups.has(branch)) {
      groups.set(branch, []);
    }
    groups.get(branch).push(record);
  });
  return groups;
}

/**
 * Groups records by manager/captain hierarchy
 * @param {Array} records - Array of sales records
 * @returns {Map} - Map of manager name to records array
 */
export function groupByManager(records) {
  const groups = new Map();
  records.forEach(record => {
    const manager = record.CreatedBy || record.RMName || record.ArchitectName || 'Unknown';
    if (!groups.has(manager)) {
      groups.set(manager, []);
    }
    groups.get(manager).push(record);
  });
  return groups;
}

/**
 * Groups records by LOB category (Premium/Non-Premium)
 * @param {Array} records - Array of sales records
 * @returns {Map} - Map of category to records array
 */
export function groupByLobCategory(records) {
  const groups = new Map();
  records.forEach(record => {
    const category = mapLobToCategory(record.ProductName).primaryCategory;
    if (!groups.has(category)) {
      groups.set(category, []);
    }
    groups.get(category).push(record);
  });
  return groups;
}

/**
 * Groups records by architect/aid
 * @param {Array} records - Array of sales records
 * @returns {Map} - Map of architect key to records array
 */
export function groupByAid(records) {
  const groups = new Map();
  records.forEach(record => {
    const key = record.ArchitectNumber || record.ArchitectCode || record.ArchitectSource || 'Unknown';
    if (!groups.has(key)) {
      groups.set(key, []);
    }
    groups.get(key).push(record);
  });
  return groups;
}

/**
 * Calculates summary statistics for a group of records
 * @param {Array} records - Array of sales records
 * @returns {object} - Summary statistics
 */
export function calculateSummary(records) {
  const totalQty = records.reduce((sum, r) => sum + (Number(r.Qty) || 0), 0);
  const totalPrice = records.reduce((sum, r) => sum + (Number(r.Price) || 0), 0);
  const uniqueBranches = [...new Set(records.map(r => r.Branch))].length;
  const uniqueProducts = [...new Set(records.map(r => r.ProductName))].length;
  
  return {
    totalRecords: records.length,
    totalQuantity: totalQty,
    totalPrice: totalPrice,
    avgPrice: records.length > 0 ? totalPrice / records.length : 0,
    uniqueBranches,
    uniqueProducts,
  };
}

// Export category labels for consistent display
export const CATEGORY_LABELS = {
  Premium: 'Premium',
  'Non-Premium': 'Non-Premium',
  Other: 'Other',
  Unknown: 'Unknown',
};