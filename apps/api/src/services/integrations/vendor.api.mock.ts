/**
 * Vendor API Mock - Simulates an external vendor system API
 *
 * Provides product catalog retrieval, inventory status checks,
 * with retry logic (exponential backoff), circuit breaker pattern,
 * and idempotency key support for safe retries.
 */

interface Product {
  sku: string;
  name: string;
  description: string;
  unitPrice: number;
  currency: string;
  category: string;
  inStock: boolean;
  quantityAvailable: number;
}

interface CatalogResponse {
  products: Product[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface InventoryStatus {
  sku: string;
  inStock: boolean;
  quantityAvailable: number;
  reservedQuantity: number;
  lastUpdated: string;
}

interface SyncResult {
  success: boolean;
  syncedCount: number;
  errors: string[];
}

interface RetryOptions {
  maxRetries: number;
  baseDelay: number;
}

interface CircuitBreakerState {
  failures: number;
  lastFailureTime: number;
  state: 'closed' | 'open' | 'half-open';
}

const CIRCUIT_BREAKER_THRESHOLD = 5;
const CIRCUIT_BREAKER_TIMEOUT = 60000; // 1 minute

const DEFAULT_RETRY_OPTIONS: RetryOptions = {
  maxRetries: 3,
  baseDelay: 1000,
};

export class VendorApiMock {
  private products: Map<string, Product> = new Map();
  private inventory: Map<string, InventoryStatus> = new Map();
  private circuitBreaker: CircuitBreakerState = {
    failures: 0,
    lastFailureTime: 0,
    state: 'closed',
  };
  private idempotencyStore: Map<string, { result: any; timestamp: number }> = new Map();
  private readonly retryOptions: RetryOptions;

  constructor(retryOptions?: Partial<RetryOptions>) {
    this.retryOptions = { ...DEFAULT_RETRY_OPTIONS, ...retryOptions };
    this.initializeMockData();
  }

  /**
   * Initialize mock product catalog and inventory data.
   */
  private initializeMockData(): void {
    const products: Product[] = [
      {
        sku: 'SKU-001',
        name: 'Office Chair - Ergonomic',
        description: 'Adjustable ergonomic office chair with lumbar support',
        unitPrice: 299.99,
        currency: 'USD',
        category: 'Furniture',
        inStock: true,
        quantityAvailable: 45,
      },
      {
        sku: 'SKU-002',
        name: 'Laser Printer - Multi-function',
        description: 'Color laser printer with scan and copy',
        unitPrice: 449.50,
        currency: 'USD',
        category: 'Electronics',
        inStock: true,
        quantityAvailable: 12,
      },
      {
        sku: 'SKU-003',
        name: 'Standing Desk Converter',
        description: '32-inch standing desk converter for ergonomic workstations',
        unitPrice: 199.00,
        currency: 'USD',
        category: 'Furniture',
        inStock: false,
        quantityAvailable: 0,
      },
      {
        sku: 'SKU-004',
        name: 'Wireless Keyboard',
        description: 'Compact wireless keyboard with quiet keys',
        unitPrice: 79.99,
        currency: 'USD',
        category: 'Electronics',
        inStock: true,
        quantityAvailable: 150,
      },
      {
        sku: 'SKU-005',
        name: '27-inch 4K Monitor',
        description: 'IPS panel 4K monitor with USB-C connectivity',
        unitPrice: 599.00,
        currency: 'USD',
        category: 'Electronics',
        inStock: true,
        quantityAvailable: 8,
      },
      {
        sku: 'SKU-006',
        name: 'Desk Lamp - LED',
        description: 'Adjustable LED desk lamp with color temperature control',
        unitPrice: 45.99,
        currency: 'USD',
        category: 'Furniture',
        inStock: true,
        quantityAvailable: 200,
      },
    ];

    for (const product of products) {
      this.products.set(product.sku, product);
      this.inventory.set(product.sku, {
        sku: product.sku,
        inStock: product.inStock,
        quantityAvailable: product.quantityAvailable,
        reservedQuantity: 0,
        lastUpdated: new Date().toISOString(),
      });
    }
  }

  /**
   * Sleep helper for retry delays.
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Check if the circuit breaker allows requests.
   */
  private checkCircuitBreaker(): { allowed: boolean; error?: string } {
    const now = Date.now();
    if (this.circuitBreaker.state === 'open') {
      if (now - this.circuitBreaker.lastFailureTime > CIRCUIT_BREAKER_TIMEOUT) {
        this.circuitBreaker.state = 'half-open';
        this.circuitBreaker.failures = 0;
        return { allowed: true };
      }
      return { allowed: false, error: 'Circuit breaker is open - vendor service unavailable' };
    }
    return { allowed: true };
  }

  /**
   * Record a circuit breaker failure.
   */
  private recordFailure(): void {
    this.circuitBreaker.failures++;
    this.circuitBreaker.lastFailureTime = Date.now();
    if (this.circuitBreaker.failures >= CIRCUIT_BREAKER_THRESHOLD) {
      this.circuitBreaker.state = 'open';
    }
  }

  /**
   * Record a circuit breaker success.
   */
  private recordSuccess(): void {
    this.circuitBreaker.failures = 0;
    this.circuitBreaker.state = 'closed';
  }

  /**
   * Execute a function with retry logic and exponential backoff.
   * Circuit breaker prevents cascading failures.
   */
  private async withRetry<T>(fn: () => Promise<T>, options: RetryOptions = this.retryOptions): Promise<T> {
    const cbCheck = this.checkCircuitBreaker();
    if (!cbCheck.allowed) {
      throw new Error(cbCheck.error);
    }

    let lastError: Error;
    for (let attempt = 0; attempt <= options.maxRetries; attempt++) {
      try {
        const result = await fn();
        this.recordSuccess();
        return result;
      } catch (error) {
        lastError = error as Error;

        // Do not retry on permanent errors (e.g. not found)
        if (lastError.message.includes('not found')) {
          this.recordFailure();
          throw lastError;
        }

        this.recordFailure();

        if (attempt < options.maxRetries) {
          const delay = options.baseDelay * Math.pow(2, attempt);
          await this.sleep(delay);
        }
      }
    }
    throw lastError!;
  }

  /**
   * Check idempotency - return cached result if same key used recently.
   */
  private checkIdempotency(key: string): { hit: boolean; result?: any } {
    const entry = this.idempotencyStore.get(key);
    if (!entry) {
      return { hit: false };
    }
    // Cache valid for 24 hours
    if (Date.now() - entry.timestamp > 24 * 60 * 60 * 1000) {
      this.idempotencyStore.delete(key);
      return { hit: false };
    }
    return { hit: true, result: entry.result };
  }

  /**
   * Store idempotency result.
   */
  private storeIdempotency(key: string, result: any): void {
    this.idempotencyStore.set(key, { result, timestamp: Date.now() });
  }

  /**
   * Fetch product catalog with pagination.
   * Supports idempotency key for safe retries.
   */
  async getCatalog(options: {
    page?: number;
    limit?: number;
    idempotencyKey?: string;
  } = {}): Promise<{ success: boolean; data?: CatalogResponse; error?: string }> {
    const page = Math.max(1, options.page || 1);
    const limit = Math.min(100, Math.max(1, options.limit || 20));

    // Idempotency check
    if (options.idempotencyKey) {
      const cached = this.checkIdempotency(options.idempotencyKey);
      if (cached.hit) {
        return { success: true, data: cached.result };
      }
    }

    try {
      const result = await this.withRetry(async () => {
        const allProducts = Array.from(this.products.values());
        const total = allProducts.length;
        const totalPages = Math.ceil(total / limit);
        const start = (page - 1) * limit;
        const paginated = allProducts.slice(start, start + limit);

        return {
          products: paginated,
          page,
          limit,
          total,
          totalPages,
        };
      });

      if (options.idempotencyKey) {
        this.storeIdempotency(options.idempotencyKey, result);
      }

      return { success: true, data: result };
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to fetch catalog' };
    }
  }

  /**
   * Get inventory status for a specific SKU.
   * Supports idempotency key for safe retries.
   */
  async getInventoryStatus(options: {
    sku: string;
    idempotencyKey?: string;
  }): Promise<{ success: boolean; data?: InventoryStatus; error?: string }> {
    // Idempotency check
    if (options.idempotencyKey) {
      const cached = this.checkIdempotency(options.idempotencyKey);
      if (cached.hit) {
        return { success: true, data: cached.result };
      }
    }

    try {
      const result = await this.withRetry(async () => {
        const status = this.inventory.get(options.sku);
        if (!status) {
          throw new Error(`SKU not found: ${options.sku}`);
        }
        return { ...status };
      });

      if (options.idempotencyKey) {
        this.storeIdempotency(options.idempotencyKey, result);
      }

      return { success: true, data: result };
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to fetch inventory status' };
    }
  }

  /**
   * Sync vendor data (products and inventory) from external system.
   * Idempotent - safe to retry.
   */
  async sync(options: { idempotencyKey?: string } = {}): Promise<SyncResult> {
    if (options.idempotencyKey) {
      const cached = this.checkIdempotency(options.idempotencyKey);
      if (cached.hit) {
        return cached.result;
      }
    }

    try {
      const result = await this.withRetry(async () => {
        // Simulate syncing all products
        const syncedCount = this.products.size;
        return {
          success: true,
          syncedCount,
          errors: [],
        };
      });

      if (options.idempotencyKey) {
        this.storeIdempotency(options.idempotencyKey, result);
      }

      return result;
    } catch (err: any) {
      return {
        success: false,
        syncedCount: 0,
        errors: [err.message || 'Sync failed'],
      };
    }
  }

  /**
   * Get circuit breaker status for monitoring.
   */
  getCircuitBreakerStatus(): CircuitBreakerState {
    return { ...this.circuitBreaker };
  }

  /**
   * Reset circuit breaker (for testing/admin purposes).
   */
  resetCircuitBreaker(): void {
    this.circuitBreaker = {
      failures: 0,
      lastFailureTime: 0,
      state: 'closed',
    };
  }

  /**
   * Clear idempotency store (for testing).
   */
  clearIdempotencyStore(): void {
    this.idempotencyStore.clear();
  }
}
