import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';

const TYPE_META = {
  attraction: {
    title: 'Attraction',
    endpoint: 'attractions',
    requiresPrice: false,
  },
  hotel: {
    title: 'Hotel',
    endpoint: 'hotels',
    requiresPrice: true,
  },
  restaurant: {
    title: 'Restaurant',
    endpoint: 'restaurants',
    requiresPrice: false,
  },
};

const emptyForm = {
  name: '',
  description: '',
  city: '',
  entry_fee: '',
  best_time: '',
  price_per_night: '',
  contact: '',
  rating: '',
  cuisine_type: '',
  price_range: '',
  price_range_min_fcfa: '',
  price_range_max_fcfa: '',
  menu_highlights: '',
  image_url: '',
};

const locationHint = (item) => {
  if (!item) return '';
  const parts = [];
  if (item.name) parts.push(item.name);
  if (item.city && item.city !== item.name) parts.push(item.city);
  return parts.join(', ');
};

const extractFcfaRange = (value) => {
  if (value === null || value === undefined) {
    return { min: '', max: '' };
  }

  const chunks = String(value).match(/\d[\d,\s]*/g);
  if (!chunks || chunks.length < 2) {
    return { min: '', max: '' };
  }

  const toNumber = (chunk) => {
    const digits = String(chunk).replace(/\D/g, '');
    if (!digits) return null;
    const parsed = Number(digits);
    return Number.isFinite(parsed) ? parsed : null;
  };

  const min = toNumber(chunks[0]);
  const max = toNumber(chunks[1]);

  return {
    min: min === null ? '' : String(min),
    max: max === null ? '' : String(max),
  };
};

function ListingModal({ type, isOpen, onClose, initialData, onSaved }) {
  const meta = TYPE_META[type] || TYPE_META.attraction;
  const [formData, setFormData] = useState(emptyForm);
  const [locationQuery, setLocationQuery] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState(null);
  const [locationTouched, setLocationTouched] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const nextForm = { ...emptyForm, ...(initialData || {}) };

    if (type === 'restaurant') {
      const parsed = extractFcfaRange(initialData?.price_range);
      const minFromApi = initialData?.price_range_min_fcfa;
      const maxFromApi = initialData?.price_range_max_fcfa;

      nextForm.price_range_min_fcfa = (
        minFromApi === null || minFromApi === undefined || minFromApi === ''
          ? parsed.min
          : String(minFromApi)
      );
      nextForm.price_range_max_fcfa = (
        maxFromApi === null || maxFromApi === undefined || maxFromApi === ''
          ? parsed.max
          : String(maxFromApi)
      );
    }

    setFormData(nextForm);
    setLocationQuery(locationHint(initialData));
    setLocationTouched(false);
    setError('');
    setSuccessMessage('');
    setImageFile(null);
    setImagePreviewUrl(null);
  }, [isOpen, initialData, type]);

  useEffect(() => {
    return () => {
      if (imagePreviewUrl && imagePreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(imagePreviewUrl);
      }
    };
  }, [imagePreviewUrl]);

  const title = useMemo(() => {
    const action = initialData?.id ? 'Edit' : 'Add';
    return `${action} ${meta.title}`;
  }, [initialData, meta.title]);

  const parseNumber = (value, fallback = 0) => {
    if (value === '' || value === null || value === undefined) return fallback;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  };

  const parseWholeNumber = (value) => {
    if (value === '' || value === null || value === undefined) return null;
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || !Number.isInteger(parsed) || parsed < 0) return null;
    return parsed;
  };

  const handleSave = async () => {
    if (!formData.name || !formData.city) {
      setError('Name and city are required.');
      return;
    }
    const isEditing = Boolean(initialData?.id);
    const missingCoords = Boolean(
      initialData
      && (initialData.latitude === null || initialData.latitude === undefined
        || initialData.longitude === null || initialData.longitude === undefined)
    );
    const shouldSendLocation = !isEditing || locationTouched || missingCoords;
    const resolvedLocation = shouldSendLocation
      ? (locationQuery.trim() || [formData.name, formData.city].filter(Boolean).join(', '))
      : '';
    if (shouldSendLocation && !resolvedLocation) {
      setError('Location is required. Enter a city, landmark, or address.');
      return;
    }
    if (meta.requiresPrice && (formData.price_per_night === '' || formData.price_per_night === null || formData.price_per_night === undefined)) {
      setError('Price per night is required.');
      return;
    }

    setSaving(true);
    setError('');

    try {
      let payload = {
        ...formData,
      };
      if (shouldSendLocation) {
        payload.location_query = resolvedLocation;
      }

      if (type === 'attraction') {
        payload.entry_fee = parseNumber(formData.entry_fee, 0);
      }
      if (type === 'hotel') {
        payload.price_per_night = parseNumber(formData.price_per_night, 0);
        payload.rating = parseNumber(formData.rating, 0);
      }
      if (type === 'restaurant') {
        const minFcfa = parseWholeNumber(formData.price_range_min_fcfa);
        const maxFcfa = parseWholeNumber(formData.price_range_max_fcfa);

        if (minFcfa === null || maxFcfa === null) {
          setError('Minimum and maximum price must be valid whole numbers in FCFA.');
          setSaving(false);
          return;
        }
        if (minFcfa > maxFcfa) {
          setError('Minimum price cannot be greater than maximum price.');
          setSaving(false);
          return;
        }

        payload.price_range_min_fcfa = minFcfa;
        payload.price_range_max_fcfa = maxFcfa;
      }

      if (imageFile) {
        const form = new FormData();
        form.append('file', imageFile);
        const uploadRes = await axios.post('/api/uploads/public', form);
        payload.image_url = uploadRes.data?.url;
      }

      if (initialData?.id) {
        await axios.put(`/api/${meta.endpoint}/${initialData.id}`, payload);
      } else {
        await axios.post(`/api/${meta.endpoint}`, payload);
      }

      if (onSaved) {
        await onSaved();
      }
      setSuccessMessage(`${meta.title} ${initialData?.id ? 'updated' : 'created'} successfully.`);
      setTimeout(() => onClose(), 800);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>{title}</h2>

        {error && <div className="error-message">{error}</div>}
        {successMessage && <div className="success-message">{successMessage}</div>}

        <div className="form-group">
          <label>Name *</label>
          <input
            type="text"
            value={formData.name || ''}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder={`Enter ${meta.title.toLowerCase()} name`}
          />
        </div>

        <div className="form-group">
          <label>Description</label>
          <textarea
            value={formData.description || ''}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            placeholder="Enter description"
            rows="3"
          />
        </div>

        <div className="form-group">
          <label>City *</label>
          <input
            type="text"
            value={formData.city || ''}
            onChange={(e) => setFormData({ ...formData, city: e.target.value })}
            placeholder="Enter city"
          />
        </div>

        <div className="form-group">
          <label>Location (city, landmark, or address) *</label>
          <input
            type="text"
            value={locationQuery}
            onChange={(e) => {
              setLocationQuery(e.target.value);
              setLocationTouched(true);
            }}
            placeholder="e.g. Eiffel Tower, Paris"
          />
        </div>

        <div className="form-group">
          <label>Image (upload)</label>
          {(imagePreviewUrl || formData.image_url) && (
            <div style={{ marginBottom: 12 }}>
              <img
                src={imagePreviewUrl || formData.image_url}
                alt="Preview"
                style={{
                  width: '100%',
                  height: '180px',
                  objectFit: 'cover',
                  borderRadius: '12px',
                  border: '1px solid var(--gray-200)'
                }}
              />
            </div>
          )}
          <input
            type="file"
            accept="image/*"
            onChange={(e) => {
              const file = e.target.files?.[0] || null;
              setImageFile(file);
              if (imagePreviewUrl && imagePreviewUrl.startsWith('blob:')) {
                URL.revokeObjectURL(imagePreviewUrl);
              }
              setImagePreviewUrl(file ? URL.createObjectURL(file) : null);
            }}
          />
        </div>

        {type === 'attraction' && (
          <>
            <div className="form-group">
              <label>Entry Fee (FCFA)</label>
              <input
                type="number"
                value={formData.entry_fee ?? ''}
                onChange={(e) => setFormData({ ...formData, entry_fee: e.target.value })}
                placeholder="e.g. 5000"
              />
            </div>
            <div className="form-group">
              <label>Best Time to Visit</label>
              <input
                type="text"
                value={formData.best_time || ''}
                onChange={(e) => setFormData({ ...formData, best_time: e.target.value })}
                placeholder="e.g. Morning, Spring"
              />
            </div>
          </>
        )}

        {type === 'hotel' && (
          <>
            <div className="form-group">
              <label>Price per Night (FCFA) *</label>
              <input
                type="number"
                value={formData.price_per_night ?? ''}
                onChange={(e) => setFormData({ ...formData, price_per_night: e.target.value })}
                placeholder="e.g. 50000"
              />
            </div>
            <div className="form-group">
              <label>Contact</label>
              <input
                type="text"
                value={formData.contact || ''}
                onChange={(e) => setFormData({ ...formData, contact: e.target.value })}
                placeholder="Phone or email"
              />
            </div>
            <div className="form-group">
              <label>Rating (0-5)</label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="5"
                value={formData.rating ?? ''}
                onChange={(e) => setFormData({ ...formData, rating: e.target.value })}
                placeholder="e.g. 4.5"
              />
            </div>
          </>
        )}

        {type === 'restaurant' && (
          <>
            <div className="form-group">
              <label>Cuisine Type</label>
              <input
                type="text"
                value={formData.cuisine_type || ''}
                onChange={(e) => setFormData({ ...formData, cuisine_type: e.target.value })}
                placeholder="e.g. French, Italian, Local"
              />
            </div>
            <div className="form-group">
              <label>Minimum Price (FCFA) *</label>
              <input
                type="number"
                min="0"
                step="1"
                value={formData.price_range_min_fcfa ?? ''}
                onChange={(e) => setFormData({ ...formData, price_range_min_fcfa: e.target.value })}
                placeholder="e.g. 3000"
              />
            </div>
            <div className="form-group">
              <label>Maximum Price (FCFA) *</label>
              <input
                type="number"
                min="0"
                step="1"
                value={formData.price_range_max_fcfa ?? ''}
                onChange={(e) => setFormData({ ...formData, price_range_max_fcfa: e.target.value })}
                placeholder="e.g. 15000"
              />
            </div>
            <div className="form-group">
              <label>Contact</label>
              <input
                type="text"
                value={formData.contact || ''}
                onChange={(e) => setFormData({ ...formData, contact: e.target.value })}
                placeholder="Phone or email"
              />
            </div>
            <div className="form-group">
              <label>Menu Highlights</label>
              <input
                type="text"
                value={formData.menu_highlights || ''}
                onChange={(e) => setFormData({ ...formData, menu_highlights: e.target.value })}
                placeholder="e.g. Grilled Fish, Local Dishes"
              />
            </div>
          </>
        )}

        <div className="modal-actions">
          <button className="btn btn-secondary" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button className="btn" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving...' : (initialData?.id ? 'Update' : 'Create')}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ListingModal;
