import type { Thread } from '@/index';

interface CommentBylineProps {
  item: Thread['replies'][number];
}
export const CommentByline = ({ item }: CommentBylineProps) => {
  const date = new Date(item.createdAt);
  return (
    <span className='byline'>
      <span>{item.author[0]}</span>
      <b>{item.author}</b>
      <time dateTime={item.createdAt} title={date.toLocaleString()}>
        {Number.isNaN(+date)
          ? ''
          : date.toLocaleString('ru-RU', {
              day: '2-digit',
              month: '2-digit',
              hour: '2-digit',
              minute: '2-digit'
            })}
      </time>
    </span>
  );
};
