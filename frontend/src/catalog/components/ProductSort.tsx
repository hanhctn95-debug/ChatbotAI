import { useSearchParams } from 'react-router'

export default function ProductSort() {
    const [params, setParams] = useSearchParams();
    const currentSort = params.get('sort') ?? '';
  return (
    <div className="product-sort flex w-full items-center gap-2 text-sm sm:ml-auto sm:w-auto">
      <label htmlFor="product-sort">Sắp xếp</label>
      <select
        id="product-sort"
        value={currentSort}
        className="flex-1 cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-2 focus:outline-blue-600"
        onChange={(event) => {
            const newSort = event.target.value;
            const newParams = new URLSearchParams(params);
            if(newSort){
                newParams.set('sort', newSort)
            }else{
                newParams.delete('sort')
            }
            newParams.delete('page');
            setParams(newParams);
        }}
      >
        <option value="">Mặc định</option>
        <option value="price_asc">Giá thấp đến cao</option>
        <option value="price_desc">Giá cao đến thấp</option>
        <option value="rating_desc">Đánh giá cao nhất</option>
      </select>
    </div>
  );
}
