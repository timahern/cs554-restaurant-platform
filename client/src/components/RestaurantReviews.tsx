import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { reviewApi } from "../api/reviews";
import { useAuth } from "../context/AuthContext";
import type { ReviewPage } from "../types/review";
import { formatRating, getApiError } from "../utils/reservationFormat";
import Pagination from "./Pagination";

export default function RestaurantReviews({ restaurantId }: { restaurantId: string }) {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ReviewPage | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [loadError, setLoadError] = useState("");
  const [writeError, setWriteError] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const mine = data?.myReview;

  useEffect(() => {
    let current = true;
    setLoadError("");
    reviewApi.list(restaurantId, page)
      .then((result) => {
        if (current) setData(result);
      })
      .catch((error) => {
        if (current) setLoadError(getApiError(error, "Could not load reviews."));
      });
    return () => { current = false; };
  }, [restaurantId, page, refresh]);

  const write = async (form?: FormData) => {
    if (saving) return;
    setWriteError("");
    setNotice("");
    setSaving(true);
    try {
      if (form) {
        const comment = String(form.get("comment")).trim();
        if (!comment) {
          setWriteError("Enter a comment of 1–500 characters.");
          return;
        }
        await reviewApi.save(restaurantId, { rating: Number(form.get("rating")), comment }, mine?._id);
      } else if (mine) {
        await reviewApi.remove(restaurantId, mine._id);
      }
      setNotice(form ? "Review saved." : "Review deleted.");
      setData(null);
      setPage(1);
      setRefresh((n) => n + 1);
    } catch (error) {
      setWriteError(getApiError(error, "Could not update your review."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="reservation-card restaurant-reviews">
      <h2>Reviews</h2>
      {notice && <p role="status">{notice}</p>}
      {loadError ? (
        <div className="alert alert-error" role="alert">
          {loadError}{" "}
          <button type="button" className="btn btn-outline" onClick={() => setRefresh((n) => n + 1)}>
            Retry
          </button>
        </div>
      ) : !data ? <p>Loading reviews…</p> : (
        <>
          <strong>{formatRating(data.summary)}</strong>
          {!user ? (
            <p><Link to="/login">Sign in</Link> to review a completed visit.</p>
          ) : user.role === "owner" ? (
            <p>Only customers can post reviews.</p>
          ) : mine || data.canCreate ? (
            <form onSubmit={(event) => {
              event.preventDefault();
              write(new FormData(event.currentTarget));
            }}>
              <h3>{mine ? "Edit your review" : "Write a review"}</h3>
              <div className="form-group">
                <label htmlFor="rating">Rating</label>
                <select id="rating" name="rating" defaultValue={mine?.rating ?? ""} required disabled={saving}>
                  <option value="">Choose a rating</option>
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>{n} {n === 1 ? "star" : "stars"}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="comment">Comment (1–500 characters)</label>
                <textarea className="reservation-textarea" id="comment" name="comment"
                  rows={3} required maxLength={500} defaultValue={mine?.comment} disabled={saving} />
              </div>
              {writeError && <div className="alert alert-error" role="alert">{writeError}</div>}
              <div className="booking-actions">
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {mine ? "Save changes" : "Post review"}
                </button>
                {mine && (
                  <button type="button" className="btn btn-danger-outline" disabled={saving}
                    onClick={() => { if (window.confirm("Delete your review?")) write(); }}>
                    Delete review
                  </button>
                )}
              </div>
            </form>
          ) : <p>Complete a reservation here to post a review.</p>}
          {data.reviews.map((review) => (
            <article key={review._id}>
              <strong>{review.authorName} · {review.rating}/5</strong>
              <p>{review.comment}</p>
            </article>
          ))}
          {!saving && <Pagination {...data} onChange={(next) => {
            setData(null);
            setNotice("");
            setWriteError("");
            setPage(next);
          }} />}
        </>
      )}
    </section>
  );
}
