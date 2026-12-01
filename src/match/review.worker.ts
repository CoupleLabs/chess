import { ReviewLine, type ReviewRequest, type ReviewReply } from './reviewLine';

const line = new ReviewLine();
self.onmessage = ({ data }: MessageEvent<ReviewRequest>) => {
  self.postMessage({ id: data.id, reviews: line.update(data.moves) } satisfies ReviewReply);
};
