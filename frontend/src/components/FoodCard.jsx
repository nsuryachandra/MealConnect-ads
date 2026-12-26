import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, Clock, MapPin } from 'lucide-react';
import { categoryLabel, countdown, fmtNumber } from '../lib/format';
import { SPRING_SNAPPY } from './Motion';
import { CategoryIcon, FoodImage } from './ui';

export default function FoodCard({ donation }) {
  const deadline = countdown(donation.deadlineAt);
  const urgencyClass = deadline.tone === 'danger' ? 'critical' : deadline.tone === 'warning' ? 'soon' : '';

  return (
    <motion.div
      style={{ display: 'flex', width: '100%' }}
      whileHover={{ y: -3 }}
      whileTap={{ scale: 0.99 }}
      transition={SPRING_SNAPPY}
    >
      <Link to={`/app/food/${donation.id}`} className="food-card" style={{ width: '100%' }}>
        <FoodImage donation={donation}>
          <span className={`fc-deadline mono-num ${urgencyClass}`}>
            <Clock size={12} />
            {deadline.text}
          </span>
        </FoodImage>
        <div className="food-card-body">
          <span className="fc-provider">
            <CategoryIcon category={donation.category} size={13} />
            {donation.providerName}
          </span>
          <span className="fc-name">{donation.foodName}</span>
          <span className="fc-sub">
            <span>{categoryLabel(donation.category)}</span>
            <span aria-hidden="true">·</span>
            <span className="row" style={{ gap: 4 }}>
              <MapPin size={12} />
              {donation.pickupAddress
                ? donation.pickupAddress.split(',').slice(-1)[0].trim()
                : 'Pickup nearby'}
            </span>
          </span>
        </div>
        <div className="food-card-foot">
          <span className="fc-portions mono-num">{fmtNumber(donation.availableQty)} portions available</span>
          <span className="fc-arrow" aria-hidden="true">
            <ArrowRight size={15} />
          </span>
        </div>
      </Link>
    </motion.div>
  );
}
