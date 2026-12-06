import { useNavigate, useParams } from "react-router-dom";
import GoalForm from "../components/GoalForm";
import Layout from "../components/Layout";
import { useGoal, useUpdateGoal } from "../lib/goals";

export default function GoalEdit() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { data: goal } = useGoal(id);
  const update = useUpdateGoal(id);
  return (
    <Layout>
      <h1 className="text-2xl font-semibold tracking-tight">Edit goal</h1>
      {goal && (
        <GoalForm
          initial={goal}
          submitLabel="Save changes"
          pending={update.isPending}
          error={update.error}
          onSubmit={(input) => update.mutate(input, { onSuccess: () => navigate(`/goals/${id}`, { replace: true }) })}
          onCancel={() => navigate(-1)}
        />
      )}
    </Layout>
  );
}
