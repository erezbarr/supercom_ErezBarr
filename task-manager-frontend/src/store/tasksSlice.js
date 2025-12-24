const initialState = {
  items: [],
  loading: false,
  error: null
};

const SET = 'tasks/set';
const LOADING = 'tasks/loading';
const ERROR = 'tasks/error';

export function setTasks(tasks) {
  return { type: SET, payload: tasks };
}
export function setLoading(val) {
  return { type: LOADING, payload: val };
}
export function setError(err) {
  return { type: ERROR, payload: err };
}

// Async action creator (requires thunk or manual dispatch)
export function fetchTasksAsync(fetcher) {
  return async function (dispatch) {
    dispatch(setLoading(true));
    try {
      const tasks = await fetcher();
      dispatch(setTasks(tasks));
      dispatch(setError(null));
    } catch (err) {
      dispatch(setError(err.message || String(err)));
    } finally {
      dispatch(setLoading(false));
    }
  };
}

export default function tasksReducer(state = initialState, action) {
  switch (action.type) {
    case SET:
      return { ...state, items: action.payload };
    case LOADING:
      return { ...state, loading: action.payload };
    case ERROR:
      return { ...state, error: action.payload };
    default:
      return state;
  }
}
