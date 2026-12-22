import { useEffect, useState, type FormEvent } from 'react';
import { Star } from 'lucide-react';

type Review = { id: string; reviewerName: string; rating: number; comment: string; createdAt: string };
type ReviewResponse = { data: { items?: Review[]; pagination?: { total: number }; id?: string; reviewerName?: string; rating?: number; comment?: string; createdAt?: string }; error?: { message?: string } };

type ProductReviewsProps = {
  productId: string;
  rating: number;
  reviewCount: number;
  token: string | null;
  onRequireAuth: () => void;
};

export function ProductReviews({ productId, rating, reviewCount, token, onRequireAuth }: ProductReviewsProps) {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [text, setText] = useState('');
  const [score, setScore] = useState(5);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    fetch(`/api/products/${productId}/reviews?limit=8`, { signal: controller.signal })
      .then(async (response) => {
        const result = await response.json() as ReviewResponse;
        if (!response.ok) throw new Error(result.error?.message ?? 'Reviews are unavailable right now.');
        return result.data;
      })
      .then((result) => setReviews(result.items ?? []))
      .catch((error: unknown) => { if (!controller.signal.aborted) setMessage(error instanceof Error ? error.message : 'Reviews are unavailable right now.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [productId]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) { onRequireAuth(); return; }
    setSubmitting(true);
    setMessage('');
    try {
      const response = await fetch(`/api/products/${productId}/reviews`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ rating: score, comment: text }),
      });
      const result = await response.json() as ReviewResponse;
      if (!response.ok) throw new Error(result.error?.message ?? 'Review could not be posted.');
      if (result.data.id && result.data.reviewerName && result.data.comment !== undefined && result.data.rating && result.data.createdAt) {
        setReviews((current) => [result.data as Review, ...current].slice(0, 8));
      }
      setText('');
      setMessage('Thanks for sharing your thoughts.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Review could not be posted.');
    } finally {
      setSubmitting(false);
    }
  };

  return <section className="reviews-section" aria-label="Product reviews">
    <div className="reviews-heading"><strong>Shopper reviews</strong><span><Star size={12} fill="currentColor" /> {rating.toFixed(1)} <small>· {reviewCount.toLocaleString('en-IN')} ratings</small></span></div>
    {loading ? <p className="reviews-empty">Loading reviews…</p> : reviews.length ? <div className="review-list">{reviews.map((review) => <article key={review.id}><div><strong>{review.reviewerName}</strong><span>{Array.from({ length: review.rating }, (_, index) => <Star key={index} size={10} fill="currentColor" />)}</span><time>{new Date(review.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</time></div><p>{review.comment}</p></article>)}</div> : <p className="reviews-empty">No written reviews yet. Be the first to share a helpful note.</p>}
    <form className="review-form" onSubmit={submit}><label>Write a review<select aria-label="Your rating" value={score} onChange={(event) => setScore(Number(event.target.value))}><option value={5}>5 stars — Loved it</option><option value={4}>4 stars — Really good</option><option value={3}>3 stars — It’s alright</option><option value={2}>2 stars — Could be better</option><option value={1}>1 star — Disappointed</option></select></label><textarea required minLength={10} maxLength={1000} value={text} onChange={(event) => setText(event.target.value)} placeholder="What should another shopper know?" /><div className="review-submit-row"><small>{token ? 'One review per account for this product.' : 'Sign in to post a review.'}</small><button type="submit" disabled={submitting}>{submitting ? 'Posting…' : 'Post review'}</button></div>{message && <div className="review-message" role="status">{message}</div>}</form>
  </section>;
}
