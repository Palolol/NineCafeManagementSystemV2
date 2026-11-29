import CrudPage from '../components/CrudPage'
import { suppliersApi } from '../api/endpoints'

const columns = [
  { key: 'name', label: 'Name' },
  { key: 'product', label: 'Product' },
  { key: 'contactInfo', label: 'Contact' },
  { key: 'address', label: 'Address' },
  { key: 'note', label: 'Note' },
]

const fields = [
  { key: 'name', label: 'Name', required: true },
  { key: 'product', label: 'Product', required: true },
  { key: 'contactInfo', label: 'Contact info', required: true },
  { key: 'address', label: 'Address' },
  { key: 'note', label: 'Note', type: 'textarea' },
]

/**
 * Vendor and supplier contact directory page.
 */
export default function SuppliersView() {
  return (
    <CrudPage
      title="Suppliers"
      singular="supplier"
      perm="supplier"
      api={suppliersApi}
      columns={columns}
      fields={fields}
    />
  )
}
