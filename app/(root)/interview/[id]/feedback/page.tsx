import React from 'react'

const Page = ({ params }: RouteParams) => {
    const { id } = await params;
    const user = await getCurrentUser();

    const interview = await getInterviewById(id)
    if(!interview) redirect('/');

    const feedback = await getFeedbackByInterviewId({
        interviewId: id,
        userId: user?.id!,
    });

    console.log(feedback);
    
    return(
        <div>Page</div>
    )
}

export default Page
