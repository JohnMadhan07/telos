import { useNavigate } from "react-router-dom";
import GoalForm from "../components/GoalForm";
import Layout from "../components/Layout";
import { useCreateGoal } from "../lib/goals";

export default function GoalNew() {
  const navigate = useNavigate();
  const create = useCreateGoal();
  return (
    <Layout>
      <h1 className="text-2xl font-semibold tracking-tight">New goal</h1>
      <GoalForm
        submitLabel="Add goal"
        pending={create.isPending}
        error={create.error}
        onSubmit={(input) => create.mutate(input, { onSuccess: (g) => navigate(`/goals/${g.id}`, { replace: true }) })}
        onCancel={() => navigate(-1)}
      />
    </Layout>
  );
}
