import React, { useState, useEffect } from 'react';
import {
  Container,
  Row,
  Col,
  Form,
  Button,
  Spinner,
  InputGroup,
  Stack,
  Dropdown,
} from 'react-bootstrap';
import { DataGrid, type GridColDef } from '@mui/x-data-grid';
import { message } from 'antd';
import * as XLSX from 'xlsx';
import 'antd/dist/reset.css';

interface FormData {
  name: string;
  phone: string;
  email: string;
  city: string;
  requirementType: string;
  budget: string;
  message: string;
  coupon: string;
}

interface Lead extends FormData {
  id: string;
  discount: number;
  finalPrice: number;
  createdAt: string;
}

const App: React.FC = () => {
  const [form, setForm] = useState<FormData>({
    name: '',
    phone: '',
    email: '',
    city: '',
    requirementType: '',
    budget: '',
    message: '',
    coupon: '',
  });

  const [discount, setDiscount] = useState<number>(0);
  const [finalPrice, setFinalPrice] = useState<number>(0);
  const [couponApplying, setCouponApplying] = useState<boolean>(false);
  const [submitLoading, setSubmitLoading] = useState<boolean>(false);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loadingLeads, setLoadingLeads] = useState<boolean>(false);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [filterRequirement, setFilterRequirement] = useState<string>('');
  const [filterCity, setFilterCity] = useState<string>('');
  const [importing, setImporting] = useState<boolean>(false);

  const fetchLeads = async () => {
    setLoadingLeads(true);
    try {
      const response = await fetch('http://localhost:5000/api/leads');
      if (!response.ok) throw new Error('Failed to fetch leads');
      const data = await response.json();
      const leadsArray = data.success ? data.leads : [];
      const formattedLeads = leadsArray.map((lead: any) => ({
        ...lead,
        id: lead._id,
        coupon: lead.couponCode,
      }));
      setLeads(formattedLeads);
    } catch (err) {
      console.error(err);
      message.error('Could not load leads. Please refresh.');
    } finally {
      setLoadingLeads(false);
    }
  };

  useEffect(() => {
    setDiscount(0);
    setFinalPrice(0);
  }, [form.budget, form.requirementType]);

  useEffect(() => {
    fetchLeads();
  }, []);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const applyCoupon = async () => {
    if (!form.budget || isNaN(Number(form.budget))) {
      message.error('❌ Please enter a valid budget amount');
      return;
    }
    if (!form.requirementType) {
      message.error('❌ Please select a requirement type');
      return;
    }
    if (!form.email) {
      message.error('❌ Email is required for coupon validation');
      return;
    }
    if (!form.coupon.trim()) {
      message.error('❌ Please enter a coupon code');
      return;
    }

    setCouponApplying(true);

    try {
      const response = await fetch('http://localhost:5000/api/validate-coupon', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: form.coupon,
          amount: Number(form.budget),
          requirementType: form.requirementType,
          email: form.email,
        }),
      });

      const data = await response.json();

      if (data.success) {
        setDiscount(data.discount);
        setFinalPrice(data.finalPrice);
        message.success(`✅ Coupon applied! You saved ₹${data.discount}`);
      } else {
        message.error(`❌ ${data.message || 'Invalid coupon code'}`);
        setDiscount(0);
        setFinalPrice(0);
      }
    } catch (err) {
      message.error('❌ Network error. Please try again later.');
    } finally {
      setCouponApplying(false);
    }
  };

  const submitForm = async () => {
    if (!form.name || !form.phone || !form.email || !form.city || !form.requirementType) {
      message.error('❌ Please fill all required fields');
      return;
    }
    if (!form.budget || isNaN(Number(form.budget))) {
      message.error('❌ Please enter a valid budget amount');
      return;
    }

    setSubmitLoading(true);

    try {
      const response = await fetch('http://localhost:5000/api/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          amount: Number(form.budget),
          budget: Number(form.budget),
          discount,
          finalPrice,
          couponCode: form.coupon,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        message.success(`✅ ${data.message || 'Lead submitted successfully!'}`);
        setForm({
          name: '',
          phone: '',
          email: '',
          city: '',
          requirementType: '',
          budget: '',
          message: '',
          coupon: '',
        });
        setDiscount(0);
        setFinalPrice(0);
        await fetchLeads();
      } else {
        message.error(`❌ ${data.message || 'Submission failed.'}`);
      }
    } catch (err) {
      message.error('❌ Network error. Could not submit form.');
    } finally {
      setSubmitLoading(false);
    }
  };


  const filteredLeads = leads.filter((lead) => {
    const matchesSearch = searchTerm === '' || 
      lead.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      lead.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      lead.phone.includes(searchTerm) ||
      lead.city.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (lead.coupon && lead.coupon.toLowerCase().includes(searchTerm.toLowerCase()));
    
    const matchesRequirement = filterRequirement === '' || lead.requirementType === filterRequirement;
    
    const matchesCity = filterCity === '' || lead.city === filterCity;
    
    return matchesSearch && matchesRequirement && matchesCity;
  });


  const exportToExcel = () => {
    if (filteredLeads.length === 0) {
      message.warning('No data to export');
      return;
    }
    const exportData = filteredLeads.map((lead) => ({
      Name: lead.name,
      Phone: lead.phone,
      Email: lead.email,
      City: lead.city,
      'Requirement Type': lead.requirementType,
      Budget: lead.budget,
      Message: lead.message,
      Coupon: lead.coupon,
      Discount: lead.discount,
      'Final Price': lead.finalPrice,
      'Submitted On': new Date(lead.createdAt).toLocaleString(),
    }));
    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Leads');
    XLSX.writeFile(wb, `leads_export_${new Date().toISOString().slice(0,19)}.xlsx`);
    message.success('Export successful!');
  };


  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImporting(true);
    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const data = evt.target?.result;
        const workbook = XLSX.read(data, { type: 'binary' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const rows: any[] = XLSX.utils.sheet_to_json(worksheet);
        
        if (rows.length === 0) {
          message.warning('Excel file is empty');
          setImporting(false);
          return;
        }
        
        const mappedLeads = rows.map((row) => ({
          name: row.Name || row.name || '',
          phone: row.Phone || row.phone || '',
          email: row.Email || row.email || '',
          city: row.City || row.city || '',
          requirementType: row['Requirement Type'] || row.requirementType || '',
          budget: Number(row.Budget || row.budget || 0),
          amount: Number(row.Budget || row.budget || 0),
          message: row.Message || row.message || '',
          couponCode: row.Coupon || row.coupon || '',
          discount: Number(row.Discount || row.discount || 0),
          finalPrice: Number(row['Final Price'] || row.finalPrice || 0),
        }));
        
        const response = await fetch('http://localhost:5000/api/leads/import', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ leads: mappedLeads }),
        });
        
        const result = await response.json();
        if (response.ok) {
          message.success(`Imported ${result.importedCount} leads successfully`);
          fetchLeads(); 
        } else {
          message.error(result.message || 'Import failed');
        }
      } catch (error) {
        console.error(error);
        message.error('Failed to parse Excel file');
      } finally {
        setImporting(false);
        e.target.value = ''; 
      }
    };
    reader.readAsBinaryString(file);
  };

  const columns: GridColDef[] = [
    { field: 'name', headerName: 'Name', width: 130, flex: 0.8 },
    { field: 'phone', headerName: 'Phone', width: 140, flex: 0.7 },
    { field: 'email', headerName: 'Email', width: 180, flex: 1 },
    { field: 'city', headerName: 'City', width: 120, flex: 0.6 },
    { field: 'requirementType', headerName: 'Requirement', width: 140, flex: 0.8 },
    { field: 'budget', headerName: 'Budget (₹)', width: 110, flex: 0.6 },
    { field: 'message', headerName: 'Message', width: 200, flex: 1.2 },
    { field: 'coupon', headerName: 'Coupon', width: 110, flex: 0.6 },
    { field: 'discount', headerName: 'Discount (₹)', width: 120, flex: 0.6 },
    { field: 'finalPrice', headerName: 'Final Price (₹)', width: 130, flex: 0.7 },
    {
      field: 'createdAt',
      headerName: 'Submitted On',
      width: 180,
      flex: 0.9,
      valueGetter: (params: any) => new Date(params).toLocaleString(),
    },
  ];

  return (
    <Container fluid className="py-4 px-3 px-md-4">
      <Row className="justify-content-center">
        <Col xs={12} lg={10}>
          <h2 className="mb-4 text-primary">Lead Management Form</h2>

          {/* Lead Form Section (unchanged) */}
          <div className="bg-light p-4 rounded shadow-sm mb-5">
            <h4 className="mb-3">New Lead Form</h4>
            <Form>
              <Row>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Full Name *</Form.Label>
                    <Form.Control
                      type="text"
                      name="name"
                      value={form.name}
                      onChange={handleChange}
                      placeholder="John Doe"
                    />
                  </Form.Group>
                </Col>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Phone *</Form.Label>
                    <Form.Control
                      type="tel"
                      name="phone"
                      value={form.phone}
                      onChange={handleChange}
                      placeholder="+91 9876543210"
                    />
                  </Form.Group>
                </Col>
              </Row>

              <Row>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Email *</Form.Label>
                    <Form.Control
                      type="email"
                      name="email"
                      value={form.email}
                      onChange={handleChange}
                      placeholder="john@example.com"
                    />
                  </Form.Group>
                </Col>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>City *</Form.Label>
                    <Form.Select name="city" value={form.city} onChange={handleChange}>
                      <option value="">Select City</option>
                      <option>Chennai</option>
                      <option>Bangalore</option>
                      <option>Mumbai</option>
                      <option>Delhi</option>
                      <option>Hyderabad</option>
                    </Form.Select>
                  </Form.Group>
                </Col>
              </Row>

              <Row>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Requirement Type *</Form.Label>
                    <Form.Select
                      name="requirementType"
                      value={form.requirementType}
                      onChange={handleChange}
                    >
                      <option value="">Select Requirement</option>
                      <option>Service</option>
                      <option>Product</option>
                      <option>Consultation</option>
                    </Form.Select>
                  </Form.Group>
                </Col>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Budget (₹) *</Form.Label>
                    <Form.Control
                      type="number"
                      name="budget"
                      value={form.budget}
                      onChange={handleChange}
                      placeholder="50000"
                    />
                  </Form.Group>
                </Col>
              </Row>

              <Form.Group className="mb-3">
                <Form.Label>Message</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={3}
                  name="message"
                  value={form.message}
                  onChange={handleChange}
                  placeholder="Tell us about your requirements..."
                />
              </Form.Group>

              <Row className="align-items-end">
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Coupon Code</Form.Label>
                    <Form.Control
                      type="text"
                      name="coupon"
                      value={form.coupon}
                      onChange={handleChange}
                      placeholder="SAVE10"
                    />
                  </Form.Group>
                </Col>
                <Col md={6}>
                  <Button
                    variant="outline-secondary"
                    onClick={applyCoupon}
                    disabled={couponApplying}
                    className="mb-3 w-100"
                  >
                    {couponApplying ? (
                      <>
                        <Spinner as="span" animation="border" size="sm" /> Applying...
                      </>
                    ) : (
                      'Apply Coupon'
                    )}
                  </Button>
                </Col>
              </Row>

              {(discount > 0 || finalPrice > 0) && (
                <div className="bg-white p-3 rounded border mb-3">
                  <p className="mb-1 text-success">✓ Discount Applied: ₹{discount}</p>
                  <p className="mb-0 fw-bold">Final Price: ₹{finalPrice}</p>
                </div>
              )}

              <Button
                variant="primary"
                onClick={submitForm}
                disabled={submitLoading}
                className="px-4"
              >
                {submitLoading ? (
                  <>
                    <Spinner as="span" animation="border" size="sm" /> Submitting...
                  </>
                ) : (
                  'Submit Lead'
                )}
              </Button>
            </Form>
          </div>

          {/* Leads List Section with Search, Filter, Export, Import */}
          <div className="mt-4">
            <Stack direction="horizontal" gap={3} className="mb-3 flex-wrap">
              <h4 className="mb-0">Submitted Leads</h4>
              <div className="ms-auto">
                <InputGroup>
                  <Form.Control
                    type="text"
                    placeholder="Search by name, email, phone, city, coupon..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    style={{ width: '250px' }}
                  />
                </InputGroup>
              </div>
              <Form.Select
                value={filterRequirement}
                onChange={(e) => setFilterRequirement(e.target.value)}
                style={{ width: '160px' }}
              >
                <option value="">All Requirements</option>
                <option>Service</option>
                <option>Product</option>
                <option>Consultation</option>
              </Form.Select>
              <Form.Select
                value={filterCity}
                onChange={(e) => setFilterCity(e.target.value)}
                style={{ width: '140px' }}
              >
                <option value="">All Cities</option>
                <option>Chennai</option>
                <option>Bangalore</option>
                <option>Mumbai</option>
                <option>Delhi</option>
                <option>Hyderabad</option>
              </Form.Select>
              <Button variant="success" onClick={exportToExcel}>
                📎 Export Excel
              </Button>
              <Button variant="warning" as="label" htmlFor="import-excel" disabled={importing}>
                📂 Import Excel
                <input
                  type="file"
                  id="import-excel"
                  accept=".xlsx, .xls"
                  onChange={handleImport}
                  style={{ display: 'none' }}
                />
                {importing && <Spinner animation="border" size="sm" className="ms-2" />}
              </Button>
            </Stack>

            <div >
              <DataGrid
                rows={filteredLeads}
                columns={columns}
                loading={loadingLeads}
                initialState={{
                  pagination: { paginationModel: { pageSize: 10, page: 0 } },
                }}
                pageSizeOptions={[5, 10, 25]}
                disableRowSelectionOnClick
                sx={{
                  boxShadow: 2,
                  border: 0,
                  '& .MuiDataGrid-cell:hover': {
                    color: 'primary.main',
                  },
                }}
                hideFooter
              />
            </div>
          </div>
        </Col>
      </Row>
    </Container>
  );
};

export default App;