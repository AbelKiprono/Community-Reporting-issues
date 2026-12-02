import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { classifyUrgency, levelColor, levelEmoji } from '../utils/urgencyClassifier';
import { MapPin, AlertCircle, Camera, Sparkles, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

const CATEGORIES = [
  { id: 1, name: 'Road damage / Pothole' },
  { id: 2, name: 'Garbage collection' },
  { id: 3, name: 'Theft / Security' },
  { id: 4, name: 'Water / Drainage' },
  { id: 5, name: 'Streetlight / Electricity' },
  { id: 6, name: 'Other' },
];

const MAX_IMAGE_MB = 5;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp'];

export default function ReportIssue() {
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('1');
  const [addressText, setAddressText] = useState('');
  const [location, setLocation] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [locating, setLocating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // CLIP auto-suggest state
  const [imageAi, setImageAi] = useState(null); // { category, confidence, scores }
  const [imageAiLoading, setImageAiLoading] = useState(false);

  useEffect(() => { detectLocation(); }, []);

  const detectLocation = () => {
    if (!navigator.geolocation) { setError('Geolocation not supported by this browser'); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => { setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }); setLocating(false); },
      (err) => { setError('Location error: ' + err.message); setLocating(false); },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const urgency = useMemo(() => classifyUrgency(`${title}. ${description}`), [title, description]);

  // Handle image upload + call CLIP for suggestion
  const handleImage = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Only JPG, PNG, or WEBP images are allowed');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
      setError(`Image is too large. Max ${MAX_IMAGE_MB}MB.`);
      e.target.value = '';
      return;
    }

    setError('');
    setImageFile(file);
    setPreview(URL.createObjectURL(file));
    setImageAi(null);

    // Call AI service directly for image classification suggestion
    setImageAiLoading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      // Direct call to the AI microservice (not through Node — it's public)
      const aiBase = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api')
        .replace(/\/api\/?$/, '')
        .replace(':5000', ':8000'); // in dev, AI is on :8000
      // In production, we hit the AI service URL. Use a dedicated env var if available.
      const aiUrl = import.meta.env.VITE_AI_URL || aiBase;

      const res = await fetch(`${aiUrl}/predict/image`, {
        method: 'POST',
        body: formData,
      });
      if (!res.ok) throw new Error('AI unavailable');
      const data = await res.json();
      setImageAi(data);

      // Auto-suggest category if not manually set differently
      const matched = CATEGORIES.find(c => c.name === data.category);
      if (matched) {
        setCategoryId(String(matched.id));
        toast.success(`AI suggests: ${data.category}`, {
          description: `Confidence ${(data.confidence * 100).toFixed(0)}% — you can change it below`,
        });
      }
    } catch (err) {
      console.warn('Image AI unavailable:', err);
      // Silent fail — user can still pick category manually
    } finally {
      setImageAiLoading(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!location) { setError('Location required. Click "Detect" to fetch it.'); return; }

    setError('');
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('title', title);
      formData.append('description', description);
      formData.append('categoryId', categoryId);
      formData.append('lat', location.lat);
      formData.append('lng', location.lng);
      if (addressText) formData.append('addressText', addressText);
      formData.append('mlUrgencyHint', urgency.level);
      if (imageFile) formData.append('image', imageFile);

      await api.post('/issues', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      toast.success('Issue reported successfully! Admin will review it shortly.');
      navigate('/my-issues');
    } catch (err) {
      const msg = err.response?.data?.error || 'Submit failed. Please try again.';
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto pb-12">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-ink-900">Report an Issue</h1>
        <p className="text-ink-600 mt-1">Provide as much detail as possible so we can act quickly.</p>
      </div>

      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3 text-red-700">
          <AlertCircle className="w-5 h-5 mt-0.5 shrink-0" />
          <p className="text-sm">{error}</p>
        </div>
      )}

      <form onSubmit={submit} className="bg-white rounded-2xl border border-ink-200 shadow-level-1 overflow-hidden">
        <div className="p-6 md:p-8 space-y-8">
          {/* Section 1: Details */}
          <div className="space-y-4">
            <h2 className="text-sm font-semibold text-ink-900 uppercase tracking-wider text-brand-600">Issue Details</h2>
            <div>
              <label className="block text-sm font-medium text-ink-700 mb-1">Title</label>
              <input required value={title} onChange={e => setTitle(e.target.value)}
                maxLength={150}
                placeholder="e.g. Huge pothole on Kimathi Way"
                className="w-full px-4 py-2.5 bg-ink-50 border border-ink-300 rounded-lg focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-colors" />
            </div>
            <div>
              <label className="block text-sm font-medium text-ink-700 mb-1">Description</label>
              <textarea required rows={4} value={description} onChange={e => setDescription(e.target.value)}
                maxLength={1000}
                placeholder="Describe the problem. Mention if it is dangerous, who is affected, etc."
                className="w-full px-4 py-2.5 bg-ink-50 border border-ink-300 rounded-lg focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-colors" />
            </div>

            {urgency.score > 0 && (
              <div className={`p-4 rounded-lg border ${levelColor(urgency.level)} flex items-start gap-3`}>
                <span className="text-xl">{levelEmoji(urgency.level)}</span>
                <div>
                  <p className="font-semibold text-sm">Urgency Prediction: {urgency.level}</p>
                  <p className="text-xs opacity-80 mt-1">Score: {urgency.score} · Keywords: {urgency.matches.map(m => m.keyword).join(', ')}</p>
                </div>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-ink-700 mb-1">Category</label>
              <select value={categoryId} onChange={e => setCategoryId(e.target.value)}
                className="w-full px-4 py-2.5 bg-ink-50 border border-ink-300 rounded-lg focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-colors">
                {CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              {imageAi && (
                <div className="mt-2 flex items-center gap-2 text-xs text-brand-700 bg-brand-50 border border-brand-200 px-3 py-2 rounded-lg">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    <strong>AI suggests from your photo:</strong> {imageAi.category} ({(imageAi.confidence * 100).toFixed(0)}% confidence)
                  </span>
                </div>
              )}
            </div>
          </div>

          <hr className="border-ink-100" />

          {/* Section 2: Location & Evidence */}
          <div className="space-y-6">
            <h2 className="text-sm font-semibold text-ink-900 uppercase tracking-wider text-brand-600">Location & Evidence</h2>

            <div className="bg-ink-50 border border-ink-200 p-4 rounded-xl flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-white rounded-lg border border-ink-200 flex items-center justify-center">
                  <MapPin className="w-5 h-5 text-brand-600" />
                </div>
                <div>
                  <p className="font-medium text-ink-900 text-sm">Location Coordinates</p>
                  {location ? (
                    <p className="text-xs text-ink-500">📍 {location.lat.toFixed(5)}, {location.lng.toFixed(5)}</p>
                  ) : (
                    <p className="text-xs text-red-500">Not detected</p>
                  )}
                </div>
              </div>
              <button type="button" onClick={detectLocation} disabled={locating}
                className="px-4 py-2 bg-white border border-ink-300 text-ink-700 rounded-lg text-sm font-medium hover:bg-ink-50 disabled:opacity-50 transition-colors">
                {locating ? 'Detecting...' : location ? 'Update' : 'Detect'}
              </button>
            </div>

            <div>
              <label className="block text-sm font-medium text-ink-700 mb-1">Landmark / Address (Optional)</label>
              <input value={addressText} onChange={e => setAddressText(e.target.value)}
                maxLength={255}
                placeholder="e.g. Near Kimathi Market"
                className="w-full px-4 py-2.5 bg-ink-50 border border-ink-300 rounded-lg focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-colors" />
            </div>

            <div>
              <label className="block text-sm font-medium text-ink-700 mb-1">Photo Evidence (Optional)</label>
              <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-ink-300 border-dashed rounded-xl hover:border-brand-500 transition-colors bg-ink-50 relative">
                <div className="space-y-1 text-center">
                  {preview ? (
                    <img src={preview} alt="Preview" className="mx-auto h-32 object-cover rounded-md mb-2" />
                  ) : (
                    <Camera className="mx-auto h-10 w-10 text-ink-400" />
                  )}
                  <div className="flex text-sm text-ink-600 justify-center">
                    <label className="relative cursor-pointer bg-white rounded-md font-medium text-brand-600 hover:text-brand-500 focus-within:outline-none px-3 py-1">
                      <span>{preview ? 'Change photo' : 'Upload a file'}</span>
                      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleImage} className="sr-only" />
                    </label>
                  </div>
                  <p className="text-xs text-ink-500">JPG, PNG, WEBP · Max {MAX_IMAGE_MB}MB</p>
                </div>
              </div>
              {imageAiLoading && (
                <div className="mt-2 flex items-center gap-2 text-xs text-brand-700">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  AI is analyzing your photo...
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="bg-ink-50 px-6 py-4 border-t border-ink-200 flex items-center justify-end gap-3">
          <button type="button" onClick={() => navigate(-1)} className="px-4 py-2 text-sm font-medium text-ink-700 hover:text-ink-900 transition-colors">
            Cancel
          </button>
          <button disabled={submitting} type="submit"
            className="px-6 py-2.5 bg-brand-600 text-white rounded-lg text-sm font-medium hover:bg-brand-700 disabled:opacity-50 transition-colors shadow-level-1">
            {submitting ? 'Submitting...' : 'Submit Report'}
          </button>
        </div>
      </form>
    </div>
  );
}