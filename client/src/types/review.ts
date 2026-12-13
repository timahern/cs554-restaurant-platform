export interface RatingSummary {
  averageRating: number | null;
  reviewCount: number;
}

export interface ReviewInput {
  rating: number;
  comment: string;
}

export interface Review extends ReviewInput {
  _id: string;
  authorName: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReviewPage {
  reviews: Review[];
  summary: RatingSummary;
  page: number;
  limit: number;
  total: number;
  myReview: Review | null;
  canCreate: boolean;
}
