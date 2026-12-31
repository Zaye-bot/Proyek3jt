import { useState } from 'react';
import { getAdminDataService } from '../lib/service';
import { useAsyncData } from '../lib/useAsyncData';
import { formatDateTime, formatIDR } from '../lib/format';
import { Badge, Card, DataTable, LoadingState, PageHeader, Td, Th, inputClass } from '../components/ui';

export function CustomersPage() {
  const service = getAdminDataService();
  const { data, loading, error } = useAsyncData(() => service.listCustomers());
  const [query, setQuery] = useState('');

  const filtered = (data ?? []).filter((c) =>
    `${c.name} ${c.email} ${c.phone}`.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <div>
      <PageHeader
        title="Pelanggan"
        subtitle="Lihat daftar pelanggan dan ringkasan belanja dari pesanan."
      />
      <Card className="mb-5">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari nama, email, atau telepon…"
          aria-label="Cari pelanggan"
          className={`${inputClass} max-w-sm`}
        />
      </Card>
      {loading && <LoadingState />}
      {error && <p className="text-sm text-[#8A3535]">{error}</p>}
      {!loading && (
        <DataTable>
          <thead>
            <tr>
              <Th>Pelanggan</Th>
              <Th>Kontak</Th>
              <Th>Alamat</Th>
              <Th>Pesanan</Th>
              <Th>Total Belanja</Th>
              <Th>Terakhir</Th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((customer) => (
              <tr key={customer.id}>
                <Td className="font-medium">{customer.name}</Td>
                <Td className="text-xs">
                  <p>{customer.email}</p>
                  <p className="text-muted">{customer.phone}</p>
                </Td>
                <Td className="max-w-xs text-xs text-muted">{customer.address}</Td>
                <Td><Badge>{customer.totalOrders}</Badge></Td>
                <Td className="tabular-price">{formatIDR(customer.totalSpent)}</Td>
                <Td className="whitespace-nowrap text-xs text-muted">{formatDateTime(customer.lastOrderAt)}</Td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
    </div>
  );
}
